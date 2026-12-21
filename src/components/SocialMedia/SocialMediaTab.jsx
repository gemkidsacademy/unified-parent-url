import { useCallback, useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../config/api";
import {
  ACCEPT,
  BRANDS,
  POST_STATUS,
  UPLOAD_STATUS,
  formatBytes,
  formatLocal,
  postActions,
  startUploadBody,
  validateUploadForm,
} from "./socialMedia";
import "./SocialMediaTab.css";

// Social media: franchisees upload photos and videos for their centre each
// week; Claude drafts the posts; the centre checks local facts and head
// office approves. Backend: /social/... in gamified_quiz_backend.

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail;
    const message =
      typeof detail === "string"
        ? detail
        : detail?.errors
          ? Object.values(detail.errors).join(" ")
          : "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return data;
}

// XMLHttpRequest instead of fetch: it reports progress, and the signed
// bucket link must not get the backend login header.
function putFile(url, file, contentType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`${file.name} didn't upload (${xhr.status}).`));
    xhr.onerror = () => reject(new Error(`${file.name} didn't upload. Check your connection.`));
    xhr.send(file);
  });
}

function MediaThumb({ upload }) {
  if (!upload?.view_url) return <div className="social-thumb social-thumb-empty">No preview</div>;
  return upload.kind === "video" ? (
    <video className="social-thumb" src={upload.view_url} controls preload="metadata" />
  ) : (
    <img className="social-thumb" src={upload.view_url} alt={upload.note || upload.filename || "Upload"} />
  );
}

function SocialMediaTab() {
  const [summary, setSummary] = useState(null);
  const [centre, setCentre] = useState("");
  const [uploads, setUploads] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loadError, setLoadError] = useState("");

  const [brand, setBrand] = useState(BRANDS[0]);
  const [files, setFiles] = useState([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [note, setNote] = useState("");
  const [showsChildren, setShowsChildren] = useState(false);
  const [consent, setConsent] = useState(false);
  const [problems, setProblems] = useState([]);
  const [progress, setProgress] = useState({});
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [comments, setComments] = useState({});
  const [busyPost, setBusyPost] = useState(null);
  const [meta, setMeta] = useState(null);

  const isHeadOffice = Boolean(summary?.head_office);
  const centreQuery = isHeadOffice && centre ? `?center_code=${encodeURIComponent(centre)}` : "";

  const load = useCallback(async () => {
    try {
      const sum = await api(`/social/summary${centreQuery}`);
      setSummary(sum);
      if (sum.head_office) {
        api("/social/meta/status")
          .then(setMeta)
          .catch((error) => setMeta({ connected: false, problem: error.message }));
      }
      if (!sum.head_office || centreQuery) {
        const [u, p] = await Promise.all([
          api(`/social/uploads${centreQuery}`),
          api(`/social/posts${centreQuery}`),
        ]);
        setUploads(u.uploads || []);
        setPosts(p.posts || []);
      } else {
        setUploads([]);
        const p = await api("/social/posts");
        setPosts(p.posts || []);
      }
      setLoadError("");
    } catch (error) {
      setLoadError(error.message);
    }
  }, [centreQuery]);

  useEffect(() => {
    // Load after the first paint (and whenever head office picks a centre).
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const uploadsById = useMemo(() => Object.fromEntries(uploads.map((u) => [u.id, u])), [uploads]);
  const centreNames = useMemo(
    () => Object.fromEntries((summary?.centres || []).map((c) => [c.center_code, c.center_name])),
    [summary]
  );
  const canUpload = !isHeadOffice || Boolean(centre);

  const handleUpload = async (event) => {
    event.preventDefault();
    if (isUploading) return;
    setMessage("");
    const found = validateUploadForm({ brand, files, note, showsChildren, consent });
    setProblems(found);
    if (found.length) return;

    setIsUploading(true);
    const failed = [];
    for (const file of files) {
      try {
        const body = startUploadBody(file, {
          brand,
          note,
          showsChildren,
          consent,
          centerCode: isHeadOffice ? centre : null,
        });
        const started = await api("/social/uploads/start", { method: "POST", body: JSON.stringify(body) });
        await putFile(started.upload_url, file, body.content_type, (pct) =>
          setProgress((current) => ({ ...current, [file.name]: pct }))
        );
        await api(`/social/uploads/${started.upload_id}/finish`, { method: "POST" });
      } catch (error) {
        failed.push(error.message);
      }
    }
    setIsUploading(false);
    setProgress({});
    setProblems(failed);
    if (failed.length < files.length) {
      setMessage(`${files.length - failed.length} of ${files.length} uploaded. Thank you!`);
      setFiles([]);
      setFileInputKey((key) => key + 1);
      setNote("");
      setShowsChildren(false);
      setConsent(false);
    }
    load();
  };

  const removeUpload = async (upload) => {
    const used = upload.status === "used";
    const question = used
      ? "This file is in a scheduled post. Take it down from storage and pull it from unpublished posts?"
      : "Delete this upload?";
    if (!window.confirm(question)) return;
    try {
      await api(`/social/uploads/${upload.id}`, { method: "DELETE" });
      load();
    } catch (error) {
      setLoadError(error.message);
    }
  };

  const actOnPost = async (post, action) => {
    if (busyPost) return;
    const comment = (comments[post.id] || "").trim();
    if (action === "request_changes" && !comment) {
      setLoadError("Write what should change in the comment box first.");
      return;
    }
    setBusyPost(post.id);
    setLoadError("");
    try {
      const isCentreAction = action === "confirm" || action === "request_changes";
      await api(`/social/posts/${post.id}/${isCentreAction ? "review" : "decide"}`, {
        method: "POST",
        body: JSON.stringify({ action, comment }),
      });
      setComments((current) => ({ ...current, [post.id]: "" }));
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setBusyPost(null);
    }
  };

  const actionLabels = {
    confirm: "Local facts are right",
    request_changes: "Ask for changes",
    approve: "Approve",
    mark_scheduled: "Mark as scheduled",
    skip: "Skip",
  };

  return (
    <section className="social-page">
      <header className="social-card">
        <h2>Social media</h2>
        <p>
          Upload this week's photos and videos for your centre. Claude drafts the posts, you check
          the local facts, and head office approves them before they go on your Facebook and
          Instagram.
        </p>
        {isHeadOffice && (
          <label className="social-centre-picker">
            Centre
            <select value={centre} onChange={(event) => setCentre(event.target.value)}>
              <option value="">All centres (posts only)</option>
              {(summary?.centres || []).map((c) => (
                <option key={c.center_code} value={c.center_code}>
                  {c.center_name} ({c.center_code})
                </option>
              ))}
            </select>
          </label>
        )}
        {summary?.upload_deadline_local && (
          <p className="social-deadline">
            Uploads due <strong>{formatLocal(summary.upload_deadline_local)}</strong> ({summary.time_zone}).{" "}
            {summary.uploads_this_cycle} uploaded this week
            {summary.held_this_cycle ? `, ${summary.held_this_cycle} held for consent` : ""}.
          </p>
        )}
        {loadError && (
          <p className="social-error" role="alert">
            {loadError}
          </p>
        )}
      </header>

      {isHeadOffice && meta && (
        <section className="social-card">
          <h3>Meta connection</h3>
          {meta.connected ? (
            <>
              <p className="social-ok">
                Connected as {meta.system_user}. It can reach {meta.pages.length} Page
                {meta.pages.length === 1 ? "" : "s"}.
              </p>
              {meta.missing_permissions?.length > 0 && (
                <p className="social-error">Missing permissions: {meta.missing_permissions.join(", ")}</p>
              )}
              <ul className="social-files">
                {meta.pages.map((page) => (
                  <li key={page.id}>
                    {page.name} · Instagram: {page.instagram ? `@${page.instagram}` : "not linked"}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="social-error">{meta.problem}</p>
          )}
        </section>
      )}

      {canUpload && (
        <form className="social-card social-upload" onSubmit={handleUpload} noValidate>
          <h3>Upload</h3>
          <label>
            Brand
            <select value={brand} onChange={(event) => setBrand(event.target.value)}>
              {BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label>
            Photos and videos
            <input
              key={fileInputKey}
              type="file"
              multiple
              accept={ACCEPT}
              onChange={(event) => setFiles(Array.from(event.target.files || []))}
            />
          </label>
          <label className="social-wide">
            Note for the post (what happened, who, when)
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="e.g. Term 1 trial week, robotics competition, new teacher"
            />
          </label>
          <label className="social-check social-wide">
            <input type="checkbox" checked={showsChildren} onChange={(event) => setShowsChildren(event.target.checked)} />
            These photos or videos show children
          </label>
          {showsChildren && (
            <label className="social-check social-wide">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              I confirm the parents of every child shown have given consent for social media
            </label>
          )}
          {files.length > 0 && (
            <ul className="social-files social-wide">
              {files.map((file) => (
                <li key={file.name}>
                  {file.name} · {formatBytes(file.size)}
                  {progress[file.name] !== undefined && ` · ${progress[file.name]}%`}
                </li>
              ))}
            </ul>
          )}
          {problems.length > 0 && (
            <ul className="social-error social-wide" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {message && <p className="social-ok social-wide">{message}</p>}
          <div className="social-wide">
            <button type="submit" className="admin-save-button" disabled={isUploading}>
              {isUploading ? "Uploading…" : "Upload"}
            </button>
          </div>
        </form>
      )}

      <section className="social-card">
        <h3>Posts</h3>
        {posts.length === 0 && <p>No posts drafted yet. Claude drafts them on Sunday from the photos and videos uploaded by Saturday 8 pm.</p>}
        <div className="social-posts">
          {posts.map((post) => (
            <article key={post.id} className={`social-post social-status-${post.status}`}>
              <div className="social-post-media">
                {post.upload_ids.length === 0 && <div className="social-thumb social-thumb-empty">Artwork</div>}
                {post.upload_ids.map((id) => (
                  <MediaThumb key={id} upload={uploadsById[id]} />
                ))}
              </div>
              <div className="social-post-body">
                <p className="social-post-meta">
                  {isHeadOffice && !centre && `${centreNames[post.center_code] || post.center_code} · `}
                  {post.brand} · {post.format} · {post.platforms.join(" + ")} ·{" "}
                  {formatLocal(post.scheduled_local)}
                </p>
                <p className="social-badge">{POST_STATUS[post.status] || post.status}</p>
                <p className="social-caption">{post.caption}</p>
                {post.centre_comment && <p className="social-comment">Centre: {post.centre_comment}</p>}
                {post.head_office_comment && <p className="social-comment">Head office: {post.head_office_comment}</p>}
                {postActions(post.status, isHeadOffice).length > 0 && (
                  <>
                    <textarea
                      rows={2}
                      value={comments[post.id] || ""}
                      onChange={(event) => setComments((c) => ({ ...c, [post.id]: event.target.value }))}
                      placeholder="Comment (needed when asking for changes)"
                    />
                    <div className="social-actions">
                      {postActions(post.status, isHeadOffice).map((action) => (
                        <button
                          key={action}
                          type="button"
                          className={action === "approve" || action === "confirm" ? "admin-save-button" : "social-secondary"}
                          disabled={busyPost === post.id}
                          onClick={() => actOnPost(post, action)}
                        >
                          {actionLabels[action]}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {canUpload && (
        <section className="social-card">
          <h3>Uploads</h3>
          {uploads.length === 0 && <p>Nothing uploaded yet.</p>}
          <div className="social-grid">
            {uploads.map((upload) => (
              <figure key={upload.id} className={`social-upload-item social-upload-${upload.status}`}>
                <MediaThumb upload={upload} />
                <figcaption>
                  <span className="social-badge">{UPLOAD_STATUS[upload.status] || upload.status}</span>
                  <span>
                    {upload.brand} · {upload.uploaded_local}
                  </span>
                  {upload.note && <span>{upload.note}</span>}
                  {(upload.status !== "used" || isHeadOffice) && (
                    <button type="button" className="social-secondary" onClick={() => removeUpload(upload)}>
                      {upload.status === "used" ? "Take down" : "Delete"}
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}

export default SocialMediaTab;
