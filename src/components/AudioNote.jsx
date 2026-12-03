import { useAudioNote } from "../hooks/useStore.js";

export default function AudioNote() {
  const note = useAudioNote();
  if (!note) return <div className="audio-note hidden" id="audioNote"></div>;
  return (
    <div className="audio-note" id="audioNote">
      {note.retry ? (
        <>
          <p id="audioFailureText" role="status">
            {note.message}
          </p>
          <button className="btn btn-secondary" id="audioRetry" onClick={note.retry}>
            Aktifkan suara
          </button>
        </>
      ) : (
        note.message
      )}
    </div>
  );
}
