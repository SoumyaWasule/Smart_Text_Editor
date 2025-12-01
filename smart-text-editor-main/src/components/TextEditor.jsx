import React, { useState, useEffect, useRef } from "react";
import { Trie } from "./Trie";
import { kmpSearch, escapeHtml } from "./KMP";
import { getCorrection } from "./SpellChecker";
import "./TextEditor.css";

export default function TextEditor() {
  const [text, setText] = useState("Type here. Try words like 'ban', 'app', or misspell a word like 'recieve'.");
  const [pattern, setPattern] = useState("");
  const [matches, setMatches] = useState([]);
  const [current, setCurrent] = useState(-1);
  const [suggestions, setSuggestions] = useState([]);

  const editorRef = useRef(null);
  const textareaRef = useRef(null);

  const trie = useRef(new Trie()).current;

 
 useEffect(() => {
  fetch("/words.txt")
    .then((res) => res.text())
    .then((data) => {
      const words = data
        .split(/\r?\n/)
        .map((w) => w.trim())
        .filter(Boolean);
      words.forEach((word) => trie.insert(word));
    });
}, [trie]);


 function handleTextChange(e) {
  const input = e.target;
  let value = input.value;

  const start = input.selectionStart;
  const end = input.selectionEnd;

   // Determine trailing separators and the last complete token before them
   const trailingMatch = value.match(/[\s.,!?]+$/);
   const trailing = trailingMatch ? trailingMatch[0] : "";
   const core = trailing ? value.slice(0, value.length - trailing.length) : value;
   const words = core.split(/\s+/);
   const last = words[words.length - 1] || "";

  
  if (last.length > 2) {
    const lastChar = value.slice(-1);
   
    if (/\s|[.,!?]/.test(lastChar)) {
      // Provide dictionary lookup to spell checker and preserve capitalization
      const corrected = getCorrection(last, (w) => trie.contains(w));
      if (corrected !== last) {
        const delta = corrected.length - last.length;
        const newCore = core.slice(0, core.length - last.length) + corrected;
        value = newCore + trailing;

        // Adjust caret if it was at end or inside trailing
        if (textareaRef.current) {
          if (start >= core.length) {
            // caret was at or beyond end of core (i.e., before/inside trailing)
            const newStart = start + delta;
            const newEnd = end + delta;
            requestAnimationFrame(() => {
              if (textareaRef.current) {
                textareaRef.current.setSelectionRange(newStart, newEnd);
              }
            });
          }
        }
      }
    }

    const sug = trie.getSuggestions(last, 3);
    setSuggestions(sug);
  } else {
    setSuggestions([]);
  }

  setText(value);

  // If we didn't already adjust the caret due to a correction, keep it as-is
  requestAnimationFrame(() => {
    if (textareaRef.current) {
      // Do not override if we already moved the selection in the correction branch
      // We detect this heuristically: if selection currently equals start/end, set it.
      const selStart = textareaRef.current.selectionStart;
      const selEnd = textareaRef.current.selectionEnd;
      if (selStart === selEnd && selStart === start) {
        textareaRef.current.setSelectionRange(start, end);
      }
    }
  });
}



  
  useEffect(() => {
    if (!pattern.trim()) {
      setMatches([]);
      setCurrent(-1);
      return;
    }
    const m = kmpSearch(text, pattern);
    setMatches(m);
    setCurrent(m.length ? 0 : -1);
  }, [text, pattern]);

 
  function highlightText() {
    if (!matches.length) return escapeHtml(text);
    let out = "", last = 0;
    matches.forEach((idx, i) => {
      out += escapeHtml(text.slice(last, idx));
      const cls = i === current ? "match current" : "match";
      out += `<mark class="${cls}">${escapeHtml(text.slice(idx, idx + pattern.length))}</mark>`;
      last = idx + pattern.length;
    });
    out += escapeHtml(text.slice(last));
    return out;
  }

  useEffect(() => {
    if (!editorRef.current) return;
    const marks = editorRef.current.querySelectorAll("mark.match");
    if (marks.length === 0 || current < 0) return;
    const el = marks[current];
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [current]);

  function handleSuggestionClick(word) {
    const words = text.split(/\s+/);
    words[words.length - 1] = word;
    setText(words.join(" ") + " ");
    setSuggestions([]);
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.iconContainer}>
          <span style={styles.icon}>✨</span>
        </div>
        <h1 style={styles.title}>Smart Text Editor</h1>
        <p style={styles.subtitle}>Writing with Real-time Spell Check & Search</p>
      </div>

      <div style={styles.mainContent} className="mainContent">
        <div style={styles.editorSection} className="editorSection">
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>✍️</span>
            <h3 style={styles.sectionTitle}>Write Your Text</h3>
          </div>
          <div style={styles.textareaWrapper}>
            <textarea
                ref={textareaRef}       
                style={styles.textarea}
                value={text}
                onChange={handleTextChange}
                placeholder="Start typing your amazing content here..."
            />
            <div style={styles.textareaOverlay}></div>
          </div>
        </div>

        <div style={styles.controlsSection} className="controlsSection">
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>🔍</span>
            <h3 style={styles.sectionTitle}>Search & Navigate</h3>
          </div>
          
          <div style={styles.searchBox}>
            <input
              style={styles.input}
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="🔎 Search for words..."
            />
          </div>

          <div style={styles.navigationButtons}>
            <button 
              style={styles.button} 
              onClick={() => setCurrent((c) => (matches.length ? (c - 1 + matches.length) % matches.length : -1))}
              onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
            >
              ⬅️ Previous
            </button>
            <button 
              style={styles.button} 
              onClick={() => setCurrent((c) => (matches.length ? (c + 1) % matches.length : -1))}
              onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
            >
              Next ➡️
            </button>
          </div>

          <div style={styles.matchInfo}>
            {matches.length > 0 ? (
              <>
                <span style={styles.matchBadge}>{matches.length}</span>
                <span style={styles.matchText}>
                  matches found — Showing {current + 1}/{matches.length}
                </span>
              </>
            ) : pattern ? (
              <span style={styles.noMatchText}>No matches found</span>
            ) : (
              <span style={styles.hintText}>Enter a search term above</span>
            )}
          </div>

          {suggestions.length > 0 && (
            <div style={styles.suggestionsContainer}>
              <div style={styles.suggestionsHeader}>
                <span style={styles.bulbIcon}>💡</span>
                <span style={styles.suggestionsTitle}>Smart Suggestions</span>
              </div>
              <div style={styles.suggestions}>
                {suggestions.map((s, i) => (
                  <div
                    key={i}
                    style={styles.suggestionItem}
                    onClick={() => handleSuggestionClick(s)}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
                      e.target.style.color = '#fff';
                      e.target.style.transform = 'translateX(5px)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.9)';
                      e.target.style.color = '#333';
                      e.target.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={styles.suggestionText}>{s}</span>
                    <span style={styles.suggestionArrow}>→</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={styles.previewSection} className="previewSection">
        <div style={styles.sectionHeader}>
          <span style={styles.sectionIcon}>👁️</span>
          <h3 style={styles.sectionTitle}>Live Preview</h3>
        </div>
        <div
          ref={editorRef}
          style={styles.preview}
          dangerouslySetInnerHTML={{ __html: highlightText() }}
        />
      </div>

      <div style={styles.footer}>
        <span style={styles.footerText}>Made  using React, KMP Algorithm & Trie Data Structure</span>
      </div>
    </div>
  );
}

const styles = {
  container: {
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "40px 20px",
    minHeight: "100vh",
    animation: "slideUp 0.8s ease-out"
  },
  header: {
    textAlign: "center",
    marginBottom: "40px",
    animation: "fadeInDown 1s ease-out"
  },
  iconContainer: {
    display: "inline-block",
    marginBottom: "15px",
    animation: "rotate360 3s ease-in-out infinite"
  },
  icon: {
    fontSize: "60px",
    filter: "drop-shadow(0 4px 20px rgba(255, 255, 255, 0.5))"
  },
  title: {
    fontSize: "48px",
    fontWeight: "800",
    background: "linear-gradient(135deg, #ffffff 0%, #f0f0f0 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
    marginBottom: "10px",
    textShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
    letterSpacing: "-1px"
  },
  subtitle: {
    fontSize: "18px",
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "400",
    textShadow: "0 2px 10px rgba(0, 0, 0, 0.2)"
  },
  mainContent: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr",
    gap: "25px",
    marginBottom: "25px"
  },
  editorSection: {
    background: "rgba(255, 255, 255, 0.95)",
    backdropFilter: "blur(20px)",
    borderRadius: "20px",
    padding: "25px",
    boxShadow: "0 10px 40px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.3)",
    animation: "fadeInLeft 0.8s ease-out",
    transition: "all 0.3s ease",
    border: "1px solid rgba(255, 255, 255, 0.3)"
  },
  controlsSection: {
    background: "rgba(255, 255, 255, 0.95)",
    backdropFilter: "blur(20px)",
    borderRadius: "20px",
    padding: "25px",
    boxShadow: "0 10px 40px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.3)",
    animation: "fadeInRight 0.8s ease-out",
    transition: "all 0.3s ease",
    border: "1px solid rgba(255, 255, 255, 0.3)"
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "20px",
    paddingBottom: "15px",
    borderBottom: "2px solid rgba(102, 126, 234, 0.2)"
  },
  sectionIcon: {
    fontSize: "24px",
    animation: "bounce 2s ease-in-out infinite"
  },
  sectionTitle: {
    fontSize: "20px",
    fontWeight: "700",
    color: "#333",
    margin: 0
  },
  textareaWrapper: {
    position: "relative"
  },
  textarea: {
    width: "100%",
    minHeight: "300px",
    borderRadius: "12px",
    border: "2px solid rgba(102, 126, 234, 0.2)",
    padding: "16px",
    fontFamily: "'Consolas', 'Monaco', monospace",
    fontSize: "15px",
    lineHeight: "1.6",
    resize: "vertical",
    background: "rgba(255, 255, 255, 0.8)",
    transition: "all 0.3s ease",
    outline: "none",
    boxShadow: "inset 0 2px 8px rgba(0, 0, 0, 0.05)"
  },
  textareaOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: "none",
    borderRadius: "12px",
    transition: "all 0.3s ease"
  },
  searchBox: {
    marginBottom: "20px"
  },
  input: {
    width: "100%",
    padding: "14px 18px",
    border: "2px solid rgba(102, 126, 234, 0.2)",
    borderRadius: "12px",
    fontSize: "15px",
    background: "rgba(255, 255, 255, 0.8)",
    transition: "all 0.3s ease",
    outline: "none",
    fontFamily: "'Segoe UI', sans-serif",
    boxShadow: "inset 0 2px 8px rgba(0, 0, 0, 0.05)"
  },
  navigationButtons: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px"
  },
  button: {
    flex: 1,
    padding: "12px 20px",
    borderRadius: "12px",
    fontWeight: "600",
    border: "none",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "#fff",
    cursor: "pointer",
    transition: "all 0.3s ease",
    fontSize: "14px",
    boxShadow: "0 4px 15px rgba(102, 126, 234, 0.4)",
    outline: "none"
  },
  matchInfo: {
    background: "linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)",
    padding: "15px",
    borderRadius: "12px",
    textAlign: "center",
    marginBottom: "15px",
    border: "1px solid rgba(102, 126, 234, 0.2)"
  },
  matchBadge: {
    display: "inline-block",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "#fff",
    padding: "4px 12px",
    borderRadius: "20px",
    fontWeight: "700",
    fontSize: "14px",
    marginRight: "8px",
    boxShadow: "0 2px 10px rgba(102, 126, 234, 0.4)",
    animation: "pulse 2s ease-in-out infinite"
  },
  matchText: {
    fontSize: "14px",
    color: "#555",
    fontWeight: "500"
  },
  noMatchText: {
    fontSize: "14px",
    color: "#999",
    fontStyle: "italic"
  },
  hintText: {
    fontSize: "14px",
    color: "#aaa",
    fontStyle: "italic"
  },
  suggestionsContainer: {
    marginTop: "20px",
    animation: "slideDown 0.4s ease-out"
  },
  suggestionsHeader: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "12px"
  },
  bulbIcon: {
    fontSize: "20px",
    animation: "glow 2s ease-in-out infinite"
  },
  suggestionsTitle: {
    fontSize: "14px",
    fontWeight: "600",
    color: "#555"
  },
  suggestions: {
    display: "flex",
    flexDirection: "column",
    gap: "8px"
  },
  suggestionItem: {
    padding: "12px 16px",
    cursor: "pointer",
    borderRadius: "10px",
    transition: "all 0.3s ease",
    background: "rgba(255, 255, 255, 0.9)",
    border: "2px solid rgba(102, 126, 234, 0.2)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)"
  },
  suggestionText: {
    fontWeight: "600",
    fontSize: "14px"
  },
  suggestionArrow: {
    fontSize: "16px",
    opacity: 0.7
  },
  previewSection: {
    background: "rgba(255, 255, 255, 0.95)",
    backdropFilter: "blur(20px)",
    borderRadius: "20px",
    padding: "25px",
    boxShadow: "0 10px 40px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.3)",
    animation: "fadeInUp 0.8s ease-out",
    marginBottom: "25px",
    border: "1px solid rgba(255, 255, 255, 0.3)"
  },
  preview: {
    background: "rgba(255, 255, 255, 0.8)",
    border: "2px solid rgba(102, 126, 234, 0.2)",
    borderRadius: "12px",
    padding: "20px",
    whiteSpace: "pre-wrap",
    overflow: "auto",
    minHeight: "200px",
    fontFamily: "'Consolas', 'Monaco', monospace",
    fontSize: "15px",
    lineHeight: "1.6",
    color: "#333",
    boxShadow: "inset 0 2px 8px rgba(0, 0, 0, 0.05)"
  },
  footer: {
    textAlign: "center",
    padding: "20px",
    animation: "fadeIn 1.5s ease-out"
  },
  footerText: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: "14px",
    fontWeight: "500",
    textShadow: "0 2px 10px rgba(0, 0, 0, 0.2)"
  }
};
