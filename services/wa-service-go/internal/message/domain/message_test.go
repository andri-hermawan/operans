package domain

import (
	"errors"
	"testing"
)

func TestNormalizePhone(t *testing.T) {
	ok := map[string]string{
		"081234567890":       "6281234567890",
		"0812-3456-7890":     "6281234567890",
		"+62 812 3456 7890":  "6281234567890",
		"6281234567890":      "6281234567890",
		"6281234567890@c.us": "6281234567890",
		"  081234567890  ":   "6281234567890",
		"+1 (415) 555-2671":  "14155552671",
	}
	for in, want := range ok {
		got, err := NormalizePhone(in)
		if err != nil || got != want {
			t.Errorf("NormalizePhone(%q) = %q, %v; want %q", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "abc", "0812", "1234567890123456789"} {
		if _, err := NormalizePhone(bad); !errors.Is(err, ErrInvalidInput) {
			t.Errorf("NormalizePhone(%q) harus ErrInvalidInput, got %v", bad, err)
		}
	}
}
