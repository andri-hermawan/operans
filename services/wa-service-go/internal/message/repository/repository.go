// Package repository (fitur message) = akses tabel wa.message_logs.
package repository

import (
	"context"
	"database/sql"

	"simha/wa-service/internal/message/service"
)

type Repository struct{ db *sql.DB }

func New(db *sql.DB) *Repository { return &Repository{db: db} }

// Save mencatat satu pesan keluar (memenuhi service.Logger).
func (r *Repository) Save(ctx context.Context, e service.Entry) error {
	status, errText := "sent", sql.NullString{}
	if e.Err != nil {
		status, errText = "failed", sql.NullString{String: e.Err.Error(), Valid: true}
	}
	msgID := sql.NullString{String: e.MessageID, Valid: e.MessageID != ""}
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO wa.message_logs (kind, target, status, wa_message_id, error) VALUES ($1, $2, $3, $4, $5)`,
		e.Kind, e.Target, status, msgID, errText)
	return err
}
