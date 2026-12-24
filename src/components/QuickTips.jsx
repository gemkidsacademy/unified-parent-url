const TIPS = [
  {
    icon: "🎯",
    title: "Say which term, week and subject",
    text: 'Try "What topics are covered in Term 3 Week 1 maths?" If you leave out the term, Gem AI uses the current term.',
  },
  {
    icon: "📄",
    title: "Open a booklet",
    text: 'Ask for "Week 1 booklet". You can open booklets from the current term. For other terms, ask your question and Gem AI explains it here.',
  },
  {
    icon: "🔎",
    title: "Get help with one page",
    text: 'Try "Explain page 5 of the Week 2 booklet", then ask more questions about that page.',
  },
  {
    icon: "💬",
    title: "Changing the topic?",
    text: "Gem AI remembers your last few messages, but say the term, week or topic again when you move on to something new.",
  },
  {
    icon: "⚙️",
    title: "Want more detail?",
    text: "Choose Medium or Advanced under Reasoning, next to the Send button.",
  },
];

export default function QuickTips({ onClose }) {
  return (
    <div className="quick-tips-overlay">
      <div className="quick-tips-card">
        <div className="quick-tips-header">
          <div className="quick-tips-title">💡 Quick Tips</div>
          <button
            type="button"
            className="quick-tips-close"
            onClick={onClose}
            aria-label="Close Quick Tips"
          >
            ×
          </button>
        </div>

        <div className="quick-tips-body">
          {TIPS.map(({ icon, title, text }) => (
            <div className="quick-tip-item" key={title}>
              <div className="quick-tip-icon" aria-hidden="true">{icon}</div>
              <div className="quick-tip-text">
                <div className="quick-tip-heading">{title}</div>
                <div className="quick-tip-subtext">{text}</div>
              </div>
            </div>
          ))}

          <div className="usage-notice">
            <div className="usage-notice-title">⚠️ Usage Notice</div>
            <div className="usage-notice-text">
              Use <strong>Gem AI</strong> responsibly. Chats are monitored by Gem
              Kids Academy administrators. Inappropriate use or abusive language
              may lead to restricted access and escalation to parents.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
