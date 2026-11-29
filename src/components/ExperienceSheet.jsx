import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { latestRole } from '../data/experience';

const pad = (n) => String(n + 1).padStart(2, '0');

const renderRich = (text) =>
  text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : part
  );

/**
 * Cửa sổ đen kéo từ dưới màn hình lên (full màn hình), hiện chi tiết một mục Experience.
 * Đóng bằng: nút X, phím Esc, hoặc click vào vùng tối phía trên.
 * `item` được giữ lại khi đóng để nội dung không biến mất giữa lúc trượt xuống.
 */
export default function ExperienceSheet({ open, item, index, total, onClose, onNavigate }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  // Các dự án (P.01, P.02...) đang được thu gọn: { [key]: true }. Mặc định mở hết.
  const [collapsed, setCollapsed] = useState({});
  const toggleProj = (key) => setCollapsed((c) => ({ ...c, [key]: !c[key] }));

  // Đổi công ty / mở mục khác thì mở lại tất cả
  useEffect(() => {
    setCollapsed({});
  }, [item, index]);

  // Esc to close sheet
  useEffect(() => {
    if (!open) return undefined;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' && index < total - 1) {
        onNavigate(index + 1);
        return;
      }
      if (e.key === 'ArrowLeft' && index > 0) {
        onNavigate(index - 1);
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = panelRef.current?.querySelectorAll('button:not([disabled]), [href], [tabindex="0"]');
      if (!nodes || !nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    // đợi một nhịp để visibility chuyển sang visible rồi mới focus được
    const t = setTimeout(() => closeRef.current?.focus(), 60);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
  }, [open, onClose, onNavigate, index, total]);

  // Cuộn nội dung về đầu mỗi lần mở
  useEffect(() => {
    if (open && panelRef.current) panelRef.current.scrollTop = 0;
  }, [open, item]);

  if (!item) return null;

  // Mọi mục dùng cùng cấu trúc roles → projects → tasks (xem data/experience.js)
  const roles = item.roles || [];
  const hasProjects = roles.some((r) => r.projects?.length);
  // Dàn phẳng: mỗi dự án mang theo vị trí của nó. Chỉ hiện nhãn vị trí khi có từ 2 vị trí
  // trở lên (một vị trí thì đã có ở header nên không lặp lại).
  const multiRole = roles.length > 1;
  const projects = roles.flatMap((r) => (r.projects || []).map((p) => ({ ...p, role: r.title })));
  // Achievements: chấp nhận cả chuỗi lẫn object { title, desc, date }
  const achievements = (item.achievements || []).map((a) => (typeof a === 'string' ? { title: a } : a));
  const meta = [item.job_type, item.location].filter(Boolean).join(' · ');
  // Đánh số 01/02/03 theo các mục thực sự có, không bị nhảy số khi thiếu mục
  let sec = 0;
  const nextSec = () => pad(sec++);
  // P.01, P.02... đếm liên tục xuyên suốt các vị trí
  let pj = 0;

  // portal ra body: thoát khỏi stacking context của section nên luôn nằm trên navbar / grain
  return createPortal(
    <div className={`xs ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="xs-back" onClick={onClose} />

      <div
        className="xs-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${item.company} — ${latestRole(item)}`}
      >
        <span className="xs-scan" aria-hidden="true" />

        {/* thanh trạng thái trên cùng (kiểu HUD, giống Contact card) */}
        <div className="xs-bar mono">
          <span>
            EXP.{pad(index)} / {pad(total - 1)}
          </span>
          <div className="xs-nav">
            <button
              type="button"
              className="xs-navbtn"
              onClick={() => onNavigate(index - 1)}
              disabled={index <= 0}
              aria-label="Previous company"
            >
              <span aria-hidden="true">←</span>
              <span className="xs-navtxt">Prev</span>
            </button>
            <button
              type="button"
              className="xs-navbtn"
              onClick={() => onNavigate(index + 1)}
              disabled={index >= total - 1}
              aria-label="Next company"
            >
              <span className="xs-navtxt">Next</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <button ref={closeRef} type="button" className="xs-x" onClick={onClose} aria-label="Close">
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
            </svg>
          </button>
        </div>

        <div className="xs-scroll" tabIndex={0}>
          {/* key theo index: đổi công ty thì nội dung mount lại và chạy lại hiệu ứng hiện ra */}
          <div className="xs-body" key={index}>
            {/* hàng trên: nhận diện công ty (trái) + overview (phải) */}
            <div className="xs-top">
              <header className="xs-head">
                <div className="xs-head-l">
                  <small className="mono xs-period xs-in" style={{ '--i': 0 }}>
                    {item.period}
                  </small>
                  <h3 className="xs-company xs-in" style={{ '--i': 1 }}>
                    {item.company}
                  </h3>
                </div>
                <div className="xs-head-r">
                  <p className="xs-role xs-in" style={{ '--i': 2 }}>
                    {latestRole(item)}
                  </p>
                  {meta && (
                    <small className="mono xs-loc xs-in" style={{ '--i': 3 }}>
                      {meta}
                    </small>
                  )}
                </div>
              </header>
            </div>

            {/* What I did: full ngang, nhóm theo vị trí → dự án */}
            {hasProjects && (
              <section className="xs-sec xs-in" style={{ '--i': 4 }}>
                <h4 className="mono xs-label">
                  <i>{nextSec()}</i>What I did
                </h4>
                <div className="xs-projects">
                  {projects.map((p) => {
                    const key = `${p.role}-${p.name}`;
                    const isCollapsed = !!collapsed[key];
                    const n = pad(pj++);
                    const hasMore = p.desc || p.tech?.length > 0;
                    return (
                      <article className={`xs-proj ${isCollapsed ? 'is-collapsed' : ''}`} key={key}>
                        <header className="xs-proj-head">
                          <div className="xs-proj-meta">
                            <span className="mono xs-proj-n">P.{n}</span>
                            {multiRole && <span className="mono xs-proj-role">{p.role}</span>}
                            {/* nút thu gọn / mở rộng nội dung dự án */}
                            <button
                              type="button"
                              className="xs-proj-toggle"
                              onClick={() => toggleProj(key)}
                              aria-expanded={!isCollapsed}
                              aria-controls={`proj-body-${n}`}
                              aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} P.${n}`}
                            >
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                                <path d="M2 4.5l4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
                              </svg>
                            </button>
                          </div>
                          <h5>{p.name}</h5>
                          {hasMore && (
                            <div className="xs-collapse xs-collapse--head" aria-hidden={isCollapsed}>
                              <div>
                                <div className="xs-proj-more">
                                  {p.desc && <p>{p.desc}</p>}
                                  {p.tech?.length > 0 && (
                                    <ul className="xs-proj-tags">
                                      {p.tech.map((t) => (
                                        <li key={t} className="mono">
                                          {t}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </header>
                        <div className="xs-collapse" id={`proj-body-${n}`} aria-hidden={isCollapsed}>
                          <div>
                            <ul className="xs-list">
                              {p.tasks.map((t, k) => (
                                <li key={k}>
                                  <span className="xs-dot" aria-hidden="true" />
                                  <p>{renderRich(t)}</p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {item.tech?.length > 0 && (
                <section className="xs-sec xs-in" style={{ '--i': 6 }}>
                  <h4 className="mono xs-label">
                    <i>{nextSec()}</i>Tech
                  </h4>
                  <ul className="xs-tags">
                    {item.tech.map((t) => (
                      <li key={t} className="mono">
                        {t}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

            {/* Achievements */}
            {achievements.length > 0 && (
              <section className="xs-sec xs-in" style={{ '--i': 5 }}>
                <h4 className="mono xs-label">
                  <i>{nextSec()}</i>Achievements
                </h4>
                <ul className="xs-ach">
                  {achievements.map((a, k) => (
                    <li key={`${a.title}-${k}`}>
                      <span className="mono xs-ach-n">✦</span>
                      <div className="xs-ach-body">
                        <h5 className="xs-ach-t">{a.title}</h5>
                        {a.desc && <p className="xs-ach-d">{a.desc}</p>}
                      </div>
                      {a.date && <span className="mono xs-ach-date">{a.date}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="xs-foot mono" />
      </div>
    </div>,
    document.body
  );
}
