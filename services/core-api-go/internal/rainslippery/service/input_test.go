package service

import (
	"encoding/json"
	"strings"
	"testing"

	"simha/core-api/internal/shared/dailyinput"
)

// PATCH: isian yang tidak dikirim = dibiarkan; isian null = dikosongkan (mis. jam Stop dibatalkan).
func TestInputNullDikenali(t *testing.T) {
	var in RainSlipperyInput
	if err := json.Unmarshal([]byte(`{"rain_start":"08:00","rain_stop":null,"rainfall_mm":null}`), &in); err != nil {
		t.Fatal(err)
	}
	if in.RainStart == nil || *in.RainStart != "08:00" {
		t.Fatalf("rain_start: %v", in.RainStart)
	}
	if in.RainStop != nil || !in.Nulls["rain_stop"] || !in.Nulls["rainfall_mm"] || in.Nulls["rain_start"] || in.Nulls["location"] {
		t.Fatalf("null harus tercatat hanya untuk isian yang dikirim null: %+v", in.Nulls)
	}

	stop, mm := "09:30", 5.0
	cur := RainSlipperyInput{RainStop: &stop, RainfallMm: &mm}
	dailyinput.ClearNulls(&cur, in.Nulls)
	if cur.RainStop != nil || cur.RainfallMm != nil {
		t.Fatalf("isian null harus dikosongkan: stop=%v mm=%v", cur.RainStop, cur.RainfallMm)
	}
}

func TestInputIsianAsingTetapDitolak(t *testing.T) {
	var in RainSlipperyInput
	err := json.Unmarshal([]byte(`{"rain_start":"08:00","tidak_dikenal":1}`), &in)
	if err == nil || !strings.Contains(err.Error(), "tidak_dikenal") {
		t.Fatalf("isian asing harus ditolak: %v", err)
	}
}
