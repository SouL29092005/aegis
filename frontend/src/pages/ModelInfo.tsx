import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Fingerprint,
  ScanFace,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { StatePanel } from "../components/StatePanel";
import { api } from "../services/api";
import type { ModelInfo as ModelInfoType } from "../types/api";

const steps = [
  [
    "01",
    "Frame capture",
    "A frame is captured only when you initiate a scan. Video is never recorded.",
  ],
  [
    "02",
    "Face detection",
    "YuNet locates face regions and returns bounding boxes and landmarks.",
  ],
  [
    "03",
    "Embedding",
    "SFace converts each detected face into a normalized 128-dimensional feature vector.",
  ],
  [
    "04",
    "Comparison",
    "The vector is compared with encrypted, consenting enrollments using cosine similarity.",
  ],
  [
    "05",
    "Threshold",
    "The best score is checked against the configured threshold; lower matches remain unknown.",
  ],
];

export function ModelInfo() {
  const [info, setInfo] = useState<ModelInfoType | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api
      .modelInfo()
      .then(setInfo)
      .catch((caught: Error) => setError(caught.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <StatePanel loading={loading} error={error}>
      <>
        {info && (
          <>
            <section className="model-hero">
              <div className="model-hero-copy">
                <div className="section-kicker">SYSTEM OVERVIEW</div>
                <h2>
                  Practical face matching,
                  <br />
                  <span>built with privacy in mind.</span>
                </h2>
                <p>
                  A modular pipeline built on openly documented pretrained
                  models. No model is trained from scratch here, and performance
                  claims are not made without a labeled evaluation.
                </p>
                <div className="model-tags">
                  <span>
                    <Cpu size={13} /> OpenCV DNN
                  </span>
                  <span>
                    <ShieldCheck size={13} /> Encrypted templates
                  </span>
                  <span>
                    <Activity size={13} /> Local inference
                  </span>
                </div>
              </div>
              <div className="model-hero-art">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="orbit orbit-three" />
                <div className="hero-face">
                  <ScanFace size={64} strokeWidth={1.1} />
                </div>
                <div className="hero-data-chip">
                  <span>EMBEDDING</span>
                  <strong>128-D</strong>
                </div>
              </div>
            </section>
            <section className="model-status-grid">
              {[
                {
                  name: info.detector.name,
                  caption: "Face detection",
                  status: info.detector.ready,
                  icon: ScanFace,
                },
                {
                  name: info.embedding_model.name,
                  caption: "Face embeddings",
                  status: info.embedding_model.ready,
                  icon: Fingerprint,
                },
                {
                  name: "MongoDB",
                  caption: "Encrypted template storage",
                  status: info.database_ready,
                  icon: Database,
                },
              ].map(({ name, caption, status, icon: Icon }) => (
                <article className="panel model-status-card" key={name}>
                  <div className="model-status-icon">
                    <Icon size={18} />
                  </div>
                  <div className="model-status-copy">
                    <strong>{name}</strong>
                    <span>{caption}</span>
                  </div>
                  <span
                    className={`model-ready ${status ? "ready" : "not-ready"}`}
                  >
                    <i />
                    {status
                      ? "Ready"
                      : name === "MongoDB"
                        ? "Unavailable"
                        : "Weights missing"}
                  </span>
                </article>
              ))}
            </section>
            {!info.detector.ready || !info.embedding_model.ready ? (
              <div className="model-warning">
                <AlertTriangle size={17} />
                <span>
                  Model weights are missing. Run{" "}
                  <code>python -m app.ml.download_models</code> from the backend
                  directory, then restart the API.
                </span>
              </div>
            ) : null}
            <div className="model-details-grid">
              <section className="panel pipeline-panel">
                <div className="section-kicker">RECOGNITION PIPELINE</div>
                <h2>From frame to match</h2>
                <div className="pipeline-steps">
                  {steps.map(([number, title, description], index) => (
                    <div className="pipeline-step" key={number}>
                      <div className="pipeline-step-number">{number}</div>
                      {index < steps.length - 1 && (
                        <div className="pipeline-connector" />
                      )}
                      <div className="pipeline-step-content">
                        <strong>{title}</strong>
                        <span>{description}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="panel model-spec-panel">
                <div className="section-kicker">MODEL SPECIFICATION</div>
                <h2>What powers Aegis</h2>
                <div className="spec-row">
                  <span>Detector</span>
                  <strong>YuNet · pretrained ONNX</strong>
                </div>
                <div className="spec-row">
                  <span>Recognizer</span>
                  <strong>SFace · pretrained ONNX</strong>
                </div>
                <div className="spec-row">
                  <span>Embedding dimensions</span>
                  <strong>{info.embedding_model.embedding_dimensions}</strong>
                </div>
                <div className="spec-row">
                  <span>Similarity</span>
                  <strong>Cosine similarity</strong>
                </div>
                <div className="spec-row">
                  <span>Default cutoff</span>
                  <strong>{info.default_threshold.toFixed(2)}</strong>
                </div>
                <div className="spec-row">
                  <span>Training dataset</span>
                  <strong>Not bundled</strong>
                </div>
                <div className="model-disclaimer">
                  <AlertTriangle size={15} />
                  <span>
                    Model selection and integration are our implementation;
                    YuNet/SFace pretrained weights come from OpenCV Zoo. No
                    custom training or accuracy claims.
                  </span>
                </div>
              </section>
            </div>
            <section className="limitations-panel">
              <div>
                <div className="section-kicker">IMPORTANT CONTEXT</div>
                <h2>Limitations & responsible use</h2>
                <p>
                  Face matching is fallible. Use this tool only for consensual,
                  limited-purpose workflows—not surveillance, covert
                  identification, or access decisions without human review.
                </p>
              </div>
              <ul>
                {info.limitations.map((limitation) => (
                  <li key={limitation}>
                    <CheckCircle2 size={15} />
                    {limitation}
                  </li>
                ))}
                <li>
                  <CheckCircle2 size={15} />
                  Dataset: no public or private test dataset is bundled; record
                  no metrics until the labeled evaluation pipeline has run.
                </li>
              </ul>
            </section>
            <div className="model-footer-cta">
              <div>
                <ShieldCheck size={17} />
                <span>
                  For setup, database, model weights, and evaluation
                  methodology, see the project README.
                </span>
              </div>
              <Link to="/analytics">
                Open analytics <ArrowRight size={14} />
              </Link>
            </div>
          </>
        )}
      </>
    </StatePanel>
  );
}
