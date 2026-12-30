import { useEffect, useState } from "react";
import {
  Aperture,
  Check,
  CheckCircle2,
  CircleHelp,
  LoaderCircle,
  ShieldCheck,
  Trash2,
  UserRoundPlus,
} from "lucide-react";
import { useCamera } from "../hooks/useCamera";
import { api } from "../services/api";

const REQUIRED_SAMPLES = 3;

export function Enrollment() {
  const { videoRef, active, cameraError, start, stop, capture } = useCamera();
  const [name, setName] = useState("");
  const [userId, setUserId] = useState("");
  const [consent, setConsent] = useState(false);
  const [samples, setSamples] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => () => stop(), [stop]);

  function takeSample() {
    const image = capture();
    if (!image) {
      setError("Camera is not ready yet. Wait for the preview and try again.");
      return;
    }
    if (samples.length >= 8) {
      setError("The maximum is 8 samples.");
      return;
    }
    setError("");
    setSamples((current) => [...current, image]);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!consent) {
      setError("Explicit consent is required before enrollment.");
      return;
    }
    if (samples.length < REQUIRED_SAMPLES) {
      setError(
        `Capture at least ${REQUIRED_SAMPLES} samples before enrolling.`,
      );
      return;
    }
    setSubmitting(true);
    try {
      const user = await api.enroll({
        name: name.trim(),
        user_id: userId.trim(),
        consent,
        samples,
      });
      setSuccess(
        `${user.name} (${user.user_id}) was enrolled with ${user.sample_count} face samples.`,
      );
      setName("");
      setUserId("");
      setConsent(false);
      setSamples([]);
      stop();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Enrollment failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="enrollment-grid">
      <section className="panel enrollment-form-panel">
        <div className="panel-heading">
          <div>
            <div className="section-kicker">NEW PROFILE</div>
            <h2>Person details</h2>
            <p>Enrollment is allowed only with recorded, explicit consent.</p>
          </div>
          <div className="enroll-icon">
            <UserRoundPlus size={19} />
          </div>
        </div>
        <form onSubmit={submit}>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="person-name">
                Full name <span>*</span>
              </label>
              <input
                className="text-input"
                id="person-name"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Alex Morgan"
              />
              <small>Use the name the person asks you to use.</small>
            </div>
            <div className="form-field">
              <label htmlFor="person-id">
                Unique ID <span>*</span>
              </label>
              <input
                className="text-input"
                id="person-id"
                required
                minLength={2}
                maxLength={64}
                pattern="[-A-Za-z0-9_]+"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                placeholder="e.g. person_001"
              />
              <small>Letters, numbers, underscores, and hyphens.</small>
            </div>
          </div>
          <div className="consent-box">
            <div className="consent-box-icon">
              <ShieldCheck size={18} />
            </div>
            <label className="consent-label">
              <strong>Explicit biometric enrollment consent</strong>
              <span>
                I confirm this person has knowingly agreed to have face samples
                converted into encrypted biometric templates for this
                application. No camera footage will be stored.
              </span>
              <span className="consent-checkbox">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>I have permission to enroll this person.</span>
              </span>
            </label>
          </div>
          {error && (
            <div className="inline-error form-feedback">
              <CircleHelp size={15} />
              {error}
            </div>
          )}
          {success && (
            <div className="inline-success form-feedback">
              <CheckCircle2 size={16} />
              {success}
            </div>
          )}
          <div className="form-actions">
            <span className="required-note">* Required fields</span>
            <button
              className="button button-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Check size={16} />
              )}
              {submitting ? "Processing samples…" : "Complete enrollment"}
            </button>
          </div>
        </form>
      </section>
      <section className="panel capture-panel">
        <div className="panel-heading">
          <div>
            <div className="section-kicker">BIOMETRIC SAMPLES</div>
            <h2>Capture face samples</h2>
            <p>Capture multiple clear, front-facing images.</p>
          </div>
          <div className="sample-count">
            {samples.length}
            <span> / 8</span>
          </div>
        </div>
        <div
          className={`enrollment-camera ${active ? "enrollment-camera-active" : ""}`}
        >
          <video ref={videoRef} playsInline muted />
          {!active && (
            <div className="camera-placeholder enrollment-placeholder">
              <div className="camera-placeholder-icon">
                <Aperture size={23} />
              </div>
              <strong>Camera preview</strong>
              <span>Start the camera when the participant is ready.</span>
            </div>
          )}
          {active && <div className="camera-corner camera-corner-tl" />}
          {active && <div className="camera-corner camera-corner-tr" />}
          {active && <div className="camera-corner camera-corner-bl" />}
          {active && <div className="camera-corner camera-corner-br" />}
        </div>
        {cameraError && (
          <div className="inline-error">
            <CircleHelp size={15} />
            {cameraError}
          </div>
        )}
        <div className="capture-actions">
          {!active ? (
            <button
              className="button button-secondary full-width"
              type="button"
              onClick={() => void start()}
            >
              <Aperture size={16} /> Start camera
            </button>
          ) : (
            <>
              <button
                className="button button-primary"
                type="button"
                onClick={takeSample}
                disabled={samples.length >= 8}
              >
                <Aperture size={16} /> Capture sample
              </button>
              <button
                className="button button-quiet"
                type="button"
                onClick={stop}
              >
                Stop camera
              </button>
            </>
          )}
        </div>
        <div className="sample-strip">
          {Array.from({ length: REQUIRED_SAMPLES }, (_, index) => (
            <div
              key={index}
              className={`sample-slot ${samples[index] ? "sample-slot-filled" : ""}`}
            >
              {samples[index] ? (
                <>
                  <img
                    src={samples[index]}
                    alt={`Captured enrollment sample ${index + 1}`}
                  />
                  <span>
                    <Check size={12} /> Sample {index + 1}
                  </span>
                </>
              ) : (
                <>
                  <Aperture size={15} />
                  <span>Sample {index + 1}</span>
                </>
              )}
            </div>
          ))}
        </div>
        {samples.length > 0 && (
          <button
            className="clear-samples"
            onClick={() => setSamples([])}
            type="button"
          >
            <Trash2 size={13} /> Clear captured samples
          </button>
        )}
        <div className="capture-tip">
          <ShieldCheck size={14} />
          <span>
            Images are sent for processing only after you submit. Raw samples
            are not persisted.
          </span>
        </div>
      </section>
    </div>
  );
}
