import { useCallback, useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../config/api";
import {
  ACCEPT,
  BRANDS,
  approvalState,
  contentTypeOf,
  errorText,
  POST_STATUS,
  UPLOAD_STATUS,
  formatBytes,
  formatLocal,
  postActions,
  skipNote,
  pickedDayNote,
  confirmLabel,
  waitingForRework,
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
    throw new Error(errorText(data?.detail));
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

function MediaThumb({ upload, onOpen }) {
  if (!upload?.view_url) return <div className="social-thumb social-thumb-empty">No preview</div>;
  return upload.kind === "video" ? (
    <video className="social-thumb" src={upload.view_url} controls preload="metadata" />
  ) : (
    <button type="button" className="social-zoom" title="Open full size" onClick={() => onOpen(upload.view_url, upload.note || upload.filename || "Upload")}>
      <img className="social-thumb" src={upload.view_url} alt={upload.note || upload.filename || "Upload"} />
    </button>
  );
}

function FinishedAsset({ post, onOpen }) {
  if (!post.asset_url) return null;
  return (post.asset_content_type || "").startsWith("video/") ? (
    <video className="social-thumb social-finished" src={post.asset_url} controls preload="metadata" />
  ) : (
    <button type="button" className="social-zoom" title="Open full size" onClick={() => onOpen(post.asset_url, "Finished post")}>
      <img className="social-thumb social-finished" src={post.asset_url} alt="Finished post" />
    </button>
  );
}

function ImagePopup({ image, onClose }) {
  useEffect(() => {
    if (!image) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [image, onClose]);
  if (!image) return null;
  return (
    <div className="social-popup" role="dialog" aria-modal="true" aria-label={image.alt} onClick={onClose}>
      <button type="button" className="social-popup-close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <img src={image.url} alt={image.alt} onClick={(event) => event.stopPropagation()} />
    </div>
  );
}

function SocialMediaTab() {
  const [summary, setSummary] = useState(null);
  const [centre, setCentre] = useState("");
  const [uploads, setUploads] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [postNotice, setPostNotice] = useState("");
  const [dayDrafts, setDayDrafts] = useState({});
  // Skip asks first: post id -> true (also delete uploads) / false (keep them).
  const [skipping, setSkipping] = useState({});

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
  const [confirmedNames, setConfirmedNames] = useState({});
  const [assetProgress, setAssetProgress] = useState({});
  const [popup, setPopup] = useState(null);
  const openPopup = useCallback((url, alt) => setPopup({ url, alt }), []);
  const closePopup = useCallback(() => setPopup(null), []);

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
      const result = await api(`/social/posts/${post.id}/${isCentreAction ? "review" : "decide"}`, {
        method: "POST",
        body: JSON.stringify({
          action,
          comment,
          confirmed: Boolean(confirmedNames[post.id]),
          ...(action === "skip" ? { remove_uploads: skipping[post.id] !== false } : {}),
        }),
      });
      setPostNotice(
        result && result.rescheduled_from
          ? `Its time (${formatLocal(result.rescheduled_from)}) had passed, so it now goes out ${formatLocal(result.scheduled_local)}.`
          : action === "skip"
            ? skipNote(result)
            : ""
      );
      if (action === "skip") setSkipping((current) => ({ ...current, [post.id]: undefined }));
      setComments((current) => ({ ...current, [post.id]: "" }));
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setBusyPost(null);
    }
  };

  const attachAsset = async (post, file) => {
    if (!file || busyPost) return;
    const contentType = contentTypeOf(file);
    setBusyPost(post.id);
    setLoadError("");
    try {
      const started = await api(`/social/posts/${post.id}/asset/start`, {
        method: "POST",
        body: JSON.stringify({ content_type: contentType }),
      });
      await putFile(started.upload_url, file, started.content_type, (pct) =>
        setAssetProgress((current) => ({ ...current, [post.id]: pct }))
      );
      await api(`/social/posts/${post.id}/asset/finish`, {
        method: "POST",
        body: JSON.stringify({ key: started.key, content_type: started.content_type }),
      });
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setAssetProgress((current) => ({ ...current, [post.id]: undefined }));
      setBusyPost(null);
    }
  };

  const actionLabels = {
    confirm: "Local facts are right",
    request_changes: "Ask for changes",
    approve: "Approve for publishing",
    mark_scheduled: "I posted it myself in Meta",
    skip: "Skip",
  };

  const weekPosts = posts.filter((p) => !p.reserve);
  const sparePosts = posts.filter((p) => p.reserve);
  const thisWeekFor = (spare) =>
    weekPosts.filter(
      (p) =>
        p.center_code === spare.center_code &&
        p.brand === spare.brand &&
        !["scheduled", "publishing", "published", "skipped"].includes(p.status)
    );

  const planPost = async (post, reserve) => {
    if (busyPost) return;
    setBusyPost(post.id);
    setLoadError("");
    try {
      await api(`/social/posts/${post.id}/plan`, { method: "POST", body: JSON.stringify({ reserve }) });
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setBusyPost(null);
    }
  };

  const pickDay = async (post) => {
    const value = dayDrafts[post.id];
    if (busyPost || !value) return;
    setBusyPost(post.id);
    setLoadError("");
    try {
      const result = await api(`/social/posts/${post.id}/plan`, {
        method: "POST",
        body: JSON.stringify({ scheduled_local: value }),
      });
      setPostNotice(pickedDayNote(result));
      setDayDrafts((d) => ({ ...d, [post.id]: "" }));
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setBusyPost(null);
    }
  };

  const swapPost = async (spare, otherId) => {
    if (busyPost) return;
    setBusyPost(spare.id);
    setLoadError("");
    try {
      await api(`/social/posts/${spare.id}/swap`, { method: "POST", body: JSON.stringify({ with: otherId }) });
      load();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setBusyPost(null);
    }
  };

  const renderPost = (post) => (
    <article key={post.id} className={`social-post social-status-${post.status}`}>
      <div className="social-post-media">
        {post.asset_url ? (
          <>
            <p className="social-media-label">What will be published</p>
            <FinishedAsset post={post} onOpen={openPopup} />
          </>
        ) : (
          <p className="social-media-label">Finished image not attached yet</p>
        )}
        {post.upload_ids.length > 0 && (
          <>
            <p className="social-media-label">From the centre's uploads</p>
            {post.upload_ids.some((id) => uploadsById[id]) ? (
              <div className="social-source-thumbs">
                {post.upload_ids.map((id) => (
                  <MediaThumb key={id} upload={uploadsById[id]} onOpen={openPopup} />
                ))}
              </div>
            ) : (
              <p className="social-media-hint">Pick this centre at the top to see its uploads.</p>
            )}
          </>
        )}
      </div>
      <div className="social-post-body">
        <p className="social-post-meta">
          {isHeadOffice && !centre && `${centreNames[post.center_code] || post.center_code} · `}
          {post.brand} · {post.format} · {post.platforms.join(" + ")} ·{" "}
          {formatLocal(post.scheduled_local)}
        </p>
        <p className="social-badge">{POST_STATUS[post.status] || post.status}</p>
        {waitingForRework(post.status) && (
          <p className="social-comment">
            Changes asked for. Claude reworks it the next morning, then it comes back here to approve.
          </p>
        )}
        {post.needs_head_office && <p className="social-comment">Mentions prices, offers or results: head office approves this one.</p>}
        <p className="social-caption">{post.caption}</p>
        {post.centre_comment && <p className="social-comment">Centre: {post.centre_comment}</p>}
        {post.head_office_comment && <p className="social-comment">Head office: {post.head_office_comment}</p>}
        {post.publish_error && <p className="social-comment social-check-block">Meta: {post.publish_error}</p>}
        {post.checks && post.checks.length > 0 && (
          <ul className="social-checks">
            {post.checks.map((check) => (
              <li key={check.rule} className={`social-check-${check.level}`}>
                {check.message}
              </li>
            ))}
          </ul>
        )}
        {approvalState(post.checks).toConfirm.length > 0 && post.status !== "approved" && (
          <label className="social-checkbox">
            <input
              type="checkbox"
              checked={Boolean(confirmedNames[post.id])}
              onChange={(event) => setConfirmedNames((c) => ({ ...c, [post.id]: event.target.checked }))}
            />
            {confirmLabel(post.checks)}
          </label>
        )}
        {isHeadOffice && !["scheduled", "publishing", "published", "skipped"].includes(post.status) && (
          <label className="social-attach">
            {post.has_asset ? "Replace finished image or video" : "Attach finished image or video"}
            <input
              type="file"
              accept={ACCEPT}
              disabled={busyPost === post.id}
              onChange={(event) => {
                attachAsset(post, event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {assetProgress[post.id] !== undefined && <span> {assetProgress[post.id]}%</span>}
          </label>
        )}
        {postActions(post.status, isHeadOffice, post.needs_head_office).length > 0 && (
          <>
            <textarea
              rows={2}
              value={comments[post.id] || ""}
              onChange={(event) => setComments((c) => ({ ...c, [post.id]: event.target.value }))}
              placeholder="Comment (needed when asking for changes)"
            />
            <div className="social-actions">
              {postActions(post.status, isHeadOffice, post.needs_head_office).map((action) => (
                <button
                  key={action}
                  type="button"
                  className={action === "approve" || action === "confirm" ? "admin-save-button" : "social-secondary"}
                  disabled={
                    busyPost === post.id ||
                    (action === "approve" &&
                      (waitingForRework(post.status) ||
                        !approvalState(post.checks, confirmedNames[post.id]).canApprove))
                  }
                  title={
                    action === "approve" && waitingForRework(post.status)
                      ? "Waiting for Claude to rework this post"
                      : undefined
                  }
                  onClick={() =>
                    action === "skip" && post.upload_ids.length > 0
                      ? setSkipping((current) => ({ ...current, [post.id]: true }))
                      : actOnPost(post, action)
                  }
                >
                  {actionLabels[action]}
                </button>
              ))}
            </div>
            {skipping[post.id] !== undefined && (
              <div className="social-skip-confirm" role="group" aria-label="Skip this post">
                <label className="social-checkbox">
                  <input
                    type="checkbox"
                    checked={skipping[post.id] !== false}
                    onChange={(event) => setSkipping((current) => ({ ...current, [post.id]: event.target.checked }))}
                  />
                  Also delete the centre's upload, so it isn't used in future posts
                </label>
                <p className="social-skip-warning">
                  {skipping[post.id] !== false
                    ? "The upload will be deleted too. Untick this if you want to keep it for future posts."
                    : "The upload stays, and Claude may use it again in a later post."}{" "}
                  An upload another post still uses is always kept.
                </p>
                <div className="social-actions">
                  <button type="button" className="social-danger" disabled={busyPost === post.id} onClick={() => actOnPost(post, "skip")}>
                    Skip post
                  </button>
                  <button
                    type="button"
                    className="social-secondary"
                    onClick={() => setSkipping((current) => ({ ...current, [post.id]: undefined }))}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {!["scheduled", "publishing", "published", "skipped"].includes(post.status) && (
          <div className="social-schedule">
            {post.reserve ? (
              <>
                {thisWeekFor(post).length > 0 && (
                  <select
                    value=""
                    disabled={busyPost === post.id}
                    onChange={(event) => event.target.value && swapPost(post, Number(event.target.value))}
                  >
                    <option value="">Use this week instead of…</option>
                    {thisWeekFor(post).map((other) => (
                      <option key={other.id} value={other.id}>
                        {formatLocal(other.scheduled_local)}: {other.caption.slice(0, 40)}
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="social-secondary" disabled={busyPost === post.id} onClick={() => planPost(post, false)}>
                  Add to this week
                </button>
              </>
            ) : (
              <>
                <button type="button" className="social-secondary" disabled={busyPost === post.id} onClick={() => planPost(post, true)}>
                  Keep for a later week
                </button>
                <span className="social-schedule-divider" aria-hidden="true" />
                <label className="social-pick-day">
                  <span>Day and time</span>
                  <input
                    type="datetime-local"
                    value={dayDrafts[post.id] || post.scheduled_local || ""}
                    onChange={(event) => setDayDrafts((d) => ({ ...d, [post.id]: event.target.value }))}
                  />
                </label>
                <button
                  type="button"
                  className="social-secondary"
                  disabled={busyPost === post.id || !dayDrafts[post.id] || dayDrafts[post.id] === post.scheduled_local}
                  onClick={() => pickDay(post)}
                >
                  Set this day
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );


  return (
    <section className="social-page">
      <header className="social-card">
        <h2>Social media</h2>
        <p>
          Upload this week's photos and videos for your centre. Claude drafts the posts on Sunday;
          you check them and approve each one before it goes on your Facebook and Instagram. Posts
          that mention prices, offers or results are approved by head office.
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
        {postNotice && <p className="social-ok">{postNotice}</p>}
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
          {weekPosts.map(renderPost)}
        </div>
        {sparePosts.length > 0 && (
          <>
            <h3>Ready for later weeks</h3>
            <p className="social-media-label">
              Spare posts Claude drafted from extra uploads. Swap one into this week, or leave it for a later week. Spares
              never publish until they are moved into a week.
            </p>
            <div className="social-posts">{sparePosts.map(renderPost)}</div>
          </>
        )}
      </section>

      {canUpload && (
        <section className="social-card">
          <h3>Uploads</h3>
          {uploads.length === 0 && <p>Nothing uploaded yet.</p>}
          <div className="social-grid">
            {uploads.map((upload) => (
              <figure key={upload.id} className={`social-upload-item social-upload-${upload.status}`}>
                <MediaThumb upload={upload} onOpen={openPopup} />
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
      <ImagePopup image={popup} onClose={closePopup} />
    </section>
  );
}

export default SocialMediaTab;
