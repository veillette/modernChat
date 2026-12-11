// Voice dictation with the browser's built-in speech recognition (Web Speech API).
// The transcript goes into the textarea for the student to check before sending;
// nothing passes through the Worker. Chrome, Edge and Safari support it; where it
// is missing, the mic button stays hidden.

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

const Ctor: RecognitionCtor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition;

export function setupDictation(
  button: HTMLButtonElement,
  input: HTMLTextAreaElement,
  onError: (message: string) => void,
): { cancel(): void } {
  if (!Ctor) return { cancel() {} };
  button.hidden = false;

  let rec: Recognition | null = null;
  let base = ''; // textarea contents before this dictation began
  let finalText = '';
  let discard = false; // set when the message is sent mid-dictation

  const setListening = (on: boolean) => {
    button.classList.toggle('listening', on);
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Stop dictation' : 'Dictate (speak your message)';
  };

  const show = (interim: string) => {
    const spoken = (finalText + interim).trim();
    input.value = base && spoken ? `${base} ${spoken}` : base || spoken;
    input.scrollTop = input.scrollHeight;
  };

  button.addEventListener('click', () => {
    if (rec) {
      rec.stop();
      return;
    }
    rec = new Ctor();
    rec.lang = document.documentElement.lang || navigator.language || 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    base = input.value.trimEnd();
    finalText = '';

    discard = false;
    rec.onresult = (e) => {
      if (discard) return;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else interim += r[0].transcript;
      }
      show(interim);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        onError('Microphone access was blocked. Allow it in your browser to dictate.');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        onError(`Dictation stopped (${e.error}).`);
      }
    };
    rec.onend = () => {
      if (!discard) show('');
      rec = null;
      setListening(false);
      if (!discard) input.focus();
    };

    rec.start();
    setListening(true);
  });

  return {
    /** Stop listening without writing any more text into the textarea. */
    cancel() {
      if (!rec) return;
      discard = true;
      rec.stop();
    },
  };
}
