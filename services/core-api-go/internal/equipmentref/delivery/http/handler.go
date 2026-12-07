// Package http (fitur equipmentref) = endpoint master pilihan equipment, masing-masing dengan pola sama:
//
//	GET   /api/v1/equipment-categories|types|brands|models|classes?active=true
//	POST  /api/v1/<jenis>
//	PATCH /api/v1/<jenis>/:id
package http

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"simha/core-api/internal/equipmentref/domain"
	"simha/core-api/internal/equipmentref/service"
	"simha/core-api/internal/shared/response"
)

type Handler struct{ svc *service.Service }

func New(svc *service.Service) *Handler { return &Handler{svc: svc} }

// Register mendaftarkan route kelima jenis di grup /api/v1 (sudah dijaga RequireAccess).
func (h *Handler) Register(api *gin.RouterGroup) {
	for _, k := range domain.Kinds {
		api.GET("/"+k.Slug, h.list(k))
		api.POST("/"+k.Slug, h.save(k))
		api.PATCH("/"+k.Slug+"/:id", h.save(k))
	}
}

func (h *Handler) list(k domain.Kind) gin.HandlerFunc {
	return func(c *gin.Context) {
		list, err := h.svc.List(c.Request.Context(), response.ActorFrom(c), k, c.Query("active") == "true")
		if response.WriteError(c, err) {
			return
		}
		c.JSON(http.StatusOK, gin.H{"data": list, "count": len(list)})
	}
}

func (h *Handler) save(k domain.Kind) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, ok := response.OptionalPathUUID(c)
		if !ok {
			return
		}
		var in domain.Input
		if !response.DecodeJSON(c, &in) {
			return
		}
		if response.WriteError(c, h.svc.Save(c.Request.Context(), response.ActorFrom(c), k, id, in)) {
			return
		}
		c.Status(response.SavedStatus(id))
	}
}
