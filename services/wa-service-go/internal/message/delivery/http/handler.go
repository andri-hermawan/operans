// Package http (fitur message) = endpoint POST /send-message, /send-media, /send-group-message.
// Bentuk jawaban sama dengan server WhatsApp lama: {status:true, response:{…}} atau {status:false, message, response}.
package http

import (
	"errors"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"simha/wa-service/internal/message/domain"
	"simha/wa-service/internal/message/service"
)

type Handler struct {
	svc      *service.Service
	maxBytes int64
}

func New(svc *service.Service, maxFileBytes int64) *Handler {
	return &Handler{svc: svc, maxBytes: maxFileBytes}
}

// Register memasang ketiga route pada router yang sudah dipasangi penjaga API key.
func (h *Handler) Register(r gin.IRoutes) {
	r.POST("/send-message", h.sendMessage)
	r.POST("/send-media", h.sendMedia)
	r.POST("/send-group-message", h.sendGroup)
}

type textRequest struct {
	Number  string `json:"number" form:"number"`
	Message string `json:"message" form:"message"`
}

type mediaRequest struct {
	Number  string `json:"number" form:"number"`
	Caption string `json:"caption" form:"caption"`
	File    string `json:"file" form:"file"` // URL; upload berkas dibaca terpisah (multipart field "file")
}

type groupRequest struct {
	ID      string `json:"id" form:"id"`
	Name    string `json:"name" form:"name"`
	Message string `json:"message" form:"message"`
	File    string `json:"file" form:"file"`
	Caption string `json:"caption" form:"caption"`
}

func (h *Handler) sendMessage(c *gin.Context) {
	if !h.ready(c) {
		return
	}
	var req textRequest
	if err := c.ShouldBind(&req); err != nil {
		fail(c, http.StatusBadRequest, "permintaan tidak terbaca")
		return
	}
	r, err := h.svc.SendText(c.Request.Context(), req.Number, req.Message)
	respond(c, r, err)
}

func (h *Handler) sendMedia(c *gin.Context) {
	if !h.ready(c) {
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.maxBytes+(1<<20))
	var req mediaRequest
	if err := c.ShouldBind(&req); err != nil {
		fail(c, bodyErrorStatus(err), "permintaan tidak terbaca atau terlalu besar")
		return
	}
	in := service.MediaInput{Number: req.Number, Caption: req.Caption, URL: req.File}
	if fh, err := c.FormFile("file"); err == nil {
		f, err := h.readUpload(fh)
		if err != nil {
			fail(c, bodyErrorStatus(err), err.Error())
			return
		}
		in.File = &f
	}
	r, err := h.svc.SendMedia(c.Request.Context(), in)
	respond(c, r, err)
}

func (h *Handler) sendGroup(c *gin.Context) {
	if !h.ready(c) {
		return
	}
	var req groupRequest
	if err := c.ShouldBind(&req); err != nil {
		fail(c, http.StatusBadRequest, "permintaan tidak terbaca")
		return
	}
	r, err := h.svc.SendGroup(c.Request.Context(), service.GroupInput{
		ID: req.ID, Name: req.Name, Message: req.Message, FileURL: req.File, Caption: req.Caption,
	})
	respond(c, r, err)
}

func (h *Handler) ready(c *gin.Context) bool {
	if h.svc.Ready() {
		return true
	}
	fail(c, http.StatusServiceUnavailable, domain.ErrNotReady.Error())
	return false
}

func (h *Handler) readUpload(fh *multipart.FileHeader) (domain.File, error) {
	src, err := fh.Open()
	if err != nil {
		return domain.File{}, err
	}
	defer src.Close()
	data, err := io.ReadAll(io.LimitReader(src, h.maxBytes+1))
	if err != nil {
		return domain.File{}, err
	}
	if int64(len(data)) > h.maxBytes {
		return domain.File{}, domain.ErrFileTooLarge
	}
	mime, _, _ := strings.Cut(fh.Header.Get("Content-Type"), ";")
	if mime = strings.TrimSpace(mime); mime == "" {
		mime = http.DetectContentType(data)
	}
	return domain.File{Data: data, MimeType: mime, Name: fh.Filename}, nil
}

func respond(c *gin.Context, r service.Receipt, err error) {
	if err == nil {
		c.JSON(http.StatusOK, gin.H{"status": true, "response": gin.H{"id": r.ID, "timestamp": r.Timestamp}})
		return
	}
	switch {
	case errors.Is(err, domain.ErrNotReady):
		fail(c, http.StatusServiceUnavailable, err.Error())
	case errors.Is(err, domain.ErrInvalidInput):
		fail(c, http.StatusBadRequest, err.Error())
	case errors.Is(err, domain.ErrFileTooLarge):
		fail(c, http.StatusRequestEntityTooLarge, err.Error())
	case errors.Is(err, domain.ErrNotRegistered):
		fail(c, http.StatusUnprocessableEntity, err.Error())
	case errors.Is(err, domain.ErrGroupNotFound):
		fail(c, http.StatusNotFound, err.Error())
	default:
		slog.Error("gagal mengirim pesan", "err", err)
		fail(c, http.StatusInternalServerError, err.Error())
	}
}

func fail(c *gin.Context, code int, msg string) {
	c.JSON(code, gin.H{"status": false, "message": msg, "response": msg})
}

func bodyErrorStatus(err error) int {
	var tooBig *http.MaxBytesError
	if errors.As(err, &tooBig) || errors.Is(err, domain.ErrFileTooLarge) {
		return http.StatusRequestEntityTooLarge
	}
	return http.StatusBadRequest
}
