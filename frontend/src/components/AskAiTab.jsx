import { useEffect, useRef, useState } from 'react';
import { FiMic, FiMicOff, FiSend, FiVolume2 } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { apiRequest } from '../api/client.js';

const QUICK_CHIPS = [
  'Who is the top scorer?',
  'Current run rate?',
  'Most wickets?',
  'Last wicket?',
  'What happened last over?',
  'Extras breakdown?',
];

export function AskAiTab({ matchId }) {
  const [question, setQuestion] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const recognitionRef = useRef(null);

  const SpeechRec =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

  const submitQuestion = async (qRaw) => {
    const q = qRaw.trim();
    if (!q) return;
    setLoading(true);
    setError('');
    setQuestion('');
    try {
      const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
        method: 'POST',
        body: { question: q },
      });
      setItems((prev) => [{ id: Date.now(), q, a: res.answer, source: res.source }, ...prev]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (!SpeechRec) {
      setVoiceNote('Voice input requires a browser with Web Speech API (e.g., Chrome or Edge).');
      return;
    }

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setListening(false);
      return;
    }

    setVoiceNote('');
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    let finalTranscript = '';
    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += piece;
        else interim += piece;
      }
      setQuestion((finalTranscript || interim).trim());
    };
    rec.onerror = (event) => {
      setListening(false);
      setVoiceNote(`Voice capture error: ${event.error}. Try typing your question.`);
    };
    rec.onend = () => {
      setListening(false);
      if (finalTranscript.trim()) {
        submitQuestion(finalTranscript.trim());
      }
    };

    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const speakAnswer = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-4">
      <div
        className="rounded-3xl p-4 sm:p-5 border"
        style={{ background: 'var(--kb-apricot-bg)', borderColor: 'var(--kb-apricot-border)' }}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <HiOutlineSparkles className="w-5 h-5" style={{ color: 'var(--kb-apricot-accent)' }} />
            <h3 className="text-sm font-black" style={{ color: 'var(--kb-apricot-ink)' }}>
              Ask the Match AI
            </h3>
          </div>
          <span
            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/80 border"
            style={{ borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-accent)' }}
          >
            Voice Enabled
          </span>
        </div>
        <p className="text-xs mb-3 leading-relaxed" style={{ color: 'var(--kb-apricot-ink)', opacity: 0.85 }}>
          Grounded strictly in stored ball-by-ball stats — tap a chip, type, or use the mic to ask hands-free.
        </p>

        <div className="flex flex-wrap gap-2 mb-3.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              onClick={() => submitQuestion(chip)}
              disabled={loading}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/90 border transition hover:bg-white cursor-pointer"
              style={{ borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-ink)' }}
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={listening ? 'Listening… speak your question' : 'Ask about score, top scorer, run rate…'}
            className="flex-1 rounded-2xl px-3.5 py-2.5 text-sm bg-white border focus:outline-none focus:ring-2 focus:ring-[#9A4A18]/25"
            style={{ borderColor: listening ? 'var(--kb-emerald)' : 'var(--kb-apricot-border)', color: 'var(--kb-ink)' }}
          />
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            title={listening ? 'Stop listening' : 'Ask with voice'}
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border cursor-pointer transition ${
              listening ? 'animate-pulse text-white' : 'bg-white'
            }`}
            style={
              listening
                ? { background: 'var(--kb-crimson)', borderColor: 'var(--kb-crimson)' }
                : { borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-accent)' }
            }
          >
            {listening ? <FiMicOff className="w-4 h-4" /> : <FiMic className="w-4 h-4" />}
          </button>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            aria-label="Ask AI"
            className="px-4 h-10 rounded-2xl text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            style={{ background: 'var(--kb-emerald)' }}
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <FiSend className="w-4 h-4" />
            )}
          </button>
        </form>

        {voiceNote && (
          <p className="text-xs font-semibold mt-2" style={{ color: 'var(--kb-apricot-accent)' }}>
            {voiceNote}
          </p>
        )}
        {error && (
          <p className="text-xs font-bold mt-2" style={{ color: 'var(--kb-crimson)' }}>
            {error}
          </p>
        )}
      </div>

      {/* Answer History */}
      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="kb-card-flat rounded-2xl p-6 text-center">
            <p className="text-xs font-semibold" style={{ color: 'var(--kb-ink-muted)' }}>
              Tap a quick question, type, or press the microphone to query the live scorebook.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="kb-card-flat rounded-2xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold" style={{ color: 'var(--kb-ink-muted)' }}>
                  You asked: <span style={{ color: 'var(--kb-ink)' }}>{item.q}</span>
                </div>
                {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={() => speakAnswer(item.a)}
                    aria-label="Read answer aloud"
                    className="p-1.5 rounded-full hover:bg-black/5 shrink-0 cursor-pointer"
                    style={{ color: 'var(--kb-emerald)' }}
                  >
                    <FiVolume2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-sm font-semibold leading-relaxed" style={{ color: 'var(--kb-emerald-ink)' }}>
                {item.a}
              </p>
              <span
                className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                style={{
                  background: 'var(--kb-emerald-soft)',
                  borderColor: 'var(--kb-emerald-border)',
                  color: 'var(--kb-emerald)',
                }}
              >
                Source: Live DB · {item.source}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
