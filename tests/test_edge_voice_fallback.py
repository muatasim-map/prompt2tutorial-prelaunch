import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import tts_generator
from language_config import fallback_voice_for_language


def test_fallback_voice_is_standard_twin():
    assert fallback_voice_for_language("en") == "en-US-AndrewNeural"
    assert fallback_voice_for_language("ar") is None


def test_multilingual_failure_falls_back_to_standard_voice(tmp_path, monkeypatch):
    used = []

    async def fake(text, output_file, voice, rate="+0%", volume="+0%", pitch="+0Hz"):
        used.append(voice)
        if "Multilingual" in voice:
            raise RuntimeError("No audio was received")
        Path(output_file).write_bytes(b"audio")

    monkeypatch.setattr(tts_generator, "generate_edge_tts_fragment_async", fake)
    monkeypatch.setattr(tts_generator, "get_audio_duration", lambda p: 3.0)
    path, duration = tts_generator.EdgeTTSProvider(language="en").generate_fragment("hi", 1, str(tmp_path))
    assert used == ["en-US-AndrewMultilingualNeural", "en-US-AndrewNeural"]
    assert path and duration == 3.0


def test_empty_file_counts_as_failure_and_reports_error(tmp_path, monkeypatch):
    async def fake(text, output_file, voice, rate, volume, pitch):
        Path(output_file).write_bytes(b"")

    monkeypatch.setattr(tts_generator, "generate_edge_tts_fragment_async", fake)
    provider = tts_generator.EdgeTTSProvider(language="ar")
    assert provider.generate_fragment("hi", 1, str(tmp_path)) == (None, None)
    assert "empty audio" in provider.last_error
