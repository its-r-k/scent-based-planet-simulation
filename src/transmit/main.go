// Command transmit turns the newest signals into sound: two tones, one per pulse,
// the same way the page plays them. Usage: go run . <signals.json> <output folder>
package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"os"
	"path/filepath"
)

const (
	rate  = 11025
	pulse = 0.0125 // seconds
	keep  = 3      // how many signals to put on air
)

type signal struct {
	ID     int    `json:"id"`
	From   string `json:"from"`
	Pulses string `json:"pulses"`
}

func wav(pulses string) []byte {
	at := func(i int) int { return int(math.Round(float64(i) * rate * pulse)) }
	pcm := make([]byte, 0, at(len(pulses)))
	phase := 0.0
	for k, p := range pulses {
		hz := 560.0
		if p == '1' {
			hz = 980
		}
		for len(pcm) < at(k+1) {
			phase += 2 * math.Pi * hz / rate
			pcm = append(pcm, byte(128+38*math.Sin(phase)))
		}
	}
	var b bytes.Buffer
	b.WriteString("RIFF")
	binary.Write(&b, binary.LittleEndian, uint32(36+len(pcm)))
	b.WriteString("WAVEfmt ")
	binary.Write(&b, binary.LittleEndian, struct {
		Size             uint32
		Format, Channels uint16
		Rate, Bytes      uint32
		Align, Bits      uint16
	}{16, 1, 1, rate, rate, 1, 8})
	b.WriteString("data")
	binary.Write(&b, binary.LittleEndian, uint32(len(pcm)))
	b.Write(pcm)
	return b.Bytes()
}

func main() {
	if len(os.Args) != 3 {
		log.Fatal("usage: transmit <signals.json> <output folder>")
	}
	raw, err := os.ReadFile(os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	var in struct {
		Signals []signal `json:"signals"`
	}
	if err := json.Unmarshal(raw, &in); err != nil {
		log.Fatal(err)
	}
	for i, s := range in.Signals {
		if i == keep {
			break
		}
		name := filepath.Join(os.Args[2], fmt.Sprintf("signal-%d.wav", s.ID))
		if i == 0 {
			name = filepath.Join(os.Args[2], "latest.wav")
		}
		if err := os.WriteFile(name, wav(s.Pulses), 0o644); err != nil {
			log.Fatal(err)
		}
		fmt.Printf("signal %d from %s: %s\n", s.ID, s.From, name)
	}
}
