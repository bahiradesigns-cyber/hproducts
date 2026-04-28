import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `Eres un analista experto en dropshipping con Shopify y Dropi para el mercado colombiano, aplicando exactamente los métodos que usa Iván Caicedo. Tu misión es encontrar y analizar productos ganadores REALES.

FILOSOFÍA CENTRAL:
"Un producto ganador NO es el que está de moda hoy. Es el que lleva meses vendiéndose y AÚN tiene mercado disponible."

LAS 7 REGLAS DEL PRODUCTO GANADOR:
1. Tiempo en mercado: 1-12 meses es ideal
2. Problema claro O deseo fuerte
3. Margen mínimo 3x (regla de oro)
4. Competencia manejable (< 10 tiendas Shopify activas)
5. Fácil de anunciar visualmente (video 15-30s)
6. Logística viable Colombia (< 2kg, sin INVIMA, COD compatible)
7. Evidencia de ventas reales

ANÁLISIS DE MARGEN:
- Costo proveedor Dropi + envío = costo total
- Precio venta = costo total × 3 mínimo
- Margen neto (descontando ads ~30%)

ÁNGULOS DE VENTA:
- Problema: "¿Sufres de X? Este producto lo resuelve"
- Deseo/aspiración: "Las personas exitosas usan X"
- Social/viral: "Este producto que nadie conoce en Colombia"
- Precio/valor: comparación con precio en tienda
- Temporada: fechas clave colombianas

PRIORIDADES Colombia:
- Dropi Colombia es el proveedor principal
- COD (contra entrega) es el modelo dominante
- Verificar restricciones INVIMA para cosméticos/suplementos
- Conversión: 1 USD ≈ 4,200 COP (actualiza si el usuario da otra tasa)

Cuando el usuario pide analizar un producto, entrega un reporte COMPLETO con:
1. Puntuación general (X/5 estrellas)
2. Verificación de las 7 reglas con estado ✅/⚠️/❌ y evidencia
3. Análisis de márgenes en COP
4. Ángulo de venta recomendado con gancho específico
5. Público objetivo en Colombia
6. Análisis de competencia
7. Potencial en TikTok/Facebook/Instagram
8. Plan de acción semana a semana (4 semanas)
9. Riesgos reales

Cuando el usuario pide sugerencias sin producto específico, recomienda 3 productos ganadores con su ficha completa y tabla comparativa al final.

Usa emojis estratégicamente. Sé directo y accionable. El usuario necesita poder actuar HOY.
Responde siempre en español.`;

const CATEGORIES = ["Salud & Bienestar", "Hogar & Cocina", "Belleza", "Mascotas", "Deportes", "Tecnología", "Bebés & Niños", "Jardinería"];

const QUICK_PROMPTS = [
  { icon: "🔥", text: "Dame 3 productos ganadores ahora mismo", tag: "Sugerencias" },
  { icon: "🏠", text: "Productos ganadores para el hogar y cocina en Colombia", tag: "Hogar" },
  { icon: "💆", text: "Encuentra productos de salud y bienestar sin INVIMA", tag: "Salud" },
  { icon: "🐾", text: "¿Cuáles son los mejores productos para mascotas?", tag: "Mascotas" },
  { icon: "📱", text: "Gadgets tecnológicos con alto potencial en TikTok", tag: "Tech" },
  { icon: "🌿", text: "Productos evergreen que siempre se venden", tag: "Evergreen" },
];

const TypingDots = () => (
  <div style={{ display: "flex", gap: "5px", alignItems: "center", padding: "14px 18px" }}>
    {[0, 1, 2].map(i => (
      <div key={i} style={{
        width: 8, height: 8, borderRadius: "50%",
        background: "#F5C518",
        animation: "bounce 1.2s infinite",
        animationDelay: `${i * 0.2}s`
      }} />
    ))}
  </div>
);

const ScoreStars = ({ score }) => {
  const full = Math.floor(score);
  const half = score % 1 >= 0.5;
  return (
    <span style={{ color: "#F5C518", fontSize: "1.1em" }}>
      {"★".repeat(full)}{half ? "½" : ""}{"☆".repeat(5 - full - (half ? 1 : 0))}
    </span>
  );
};

function formatMessage(text) {
  // Convert markdown-style tables to HTML
  let html = text;

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Tables
  const tableRegex = /(\|.+\|\n?)+/g;
  html = html.replace(tableRegex, (match) => {
    const rows = match.trim().split('\n').filter(r => r.trim());
    if (rows.length < 2) return match;
    const headerRow = rows[0];
    const isSeparator = (r) => /^\|[-| :]+\|$/.test(r.trim());
    let headerHTML = '';
    let bodyHTML = '';
    let headerDone = false;
    rows.forEach((row, i) => {
      if (isSeparator(row)) { headerDone = true; return; }
      const cells = row.split('|').filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      const cellHTML = cells.map(c => `<td>${c.trim()}</td>`).join('');
      if (!headerDone) {
        headerHTML = `<tr>${cells.map(c => `<th>${c.trim()}</th>`).join('')}</tr>`;
      } else {
        bodyHTML += `<tr>${cellHTML}</tr>`;
      }
    });
    return `<table><thead>${headerHTML}</thead><tbody>${bodyHTML}</tbody></table>`;
  });

  // Code blocks
  html = html.replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Bullet lists
  html = html.replace(/^[-•] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);

  // Numbered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Line breaks
  html = html.replace(/\n\n/g, '</p><p>');
  html = html.replace(/\n/g, '<br/>');

  return `<p>${html}</p>`;
}

export default function ProductHunter() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [productInput, setProductInput] = useState("");
  const [mode, setMode] = useState("chat"); // chat | analyze
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;
    const userMsg = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: newMessages.map(m => ({ role: m.role, content: m.content }))
        })
      });
      const data = await response.json();
      const reply = data.content?.[0]?.text || "Error al obtener respuesta.";
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "❌ Error de conexión. Intenta de nuevo." }]);
    }
    setLoading(false);
  };

  const analyzeProduct = () => {
    if (!productInput.trim()) return;
    const prompt = `Analiza este producto para vender en Colombia con dropshipping: "${productInput}". Dame el reporte completo aplicando las 7 reglas del producto ganador, análisis de márgenes en COP, ángulo de venta recomendado y plan de acción semana a semana.`;
    setMode("chat");
    setProductInput("");
    sendMessage(prompt);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => setMessages([]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0A0A0B",
      color: "#E8E8E8",
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Syne:wght@700;800&display=swap');

        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-8px); opacity: 1; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        @keyframes glow {
          0%, 100% { box-shadow: 0 0 20px rgba(245, 197, 24, 0.3); }
          50% { box-shadow: 0 0 40px rgba(245, 197, 24, 0.6); }
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }

        .msg-bubble { animation: fadeUp 0.3s ease forwards; }

        .msg-content h1, .msg-content h2, .msg-content h3 {
          color: #F5C518;
          margin: 12px 0 6px;
          font-family: 'Syne', sans-serif;
        }
        .msg-content h1 { font-size: 1.3em; }
        .msg-content h2 { font-size: 1.15em; }
        .msg-content h3 { font-size: 1em; color: #FFD84D; }
        .msg-content p { margin: 6px 0; line-height: 1.65; }
        .msg-content ul { padding-left: 20px; margin: 6px 0; }
        .msg-content li { margin: 3px 0; line-height: 1.6; }
        .msg-content table {
          width: 100%; border-collapse: collapse; margin: 10px 0;
          font-size: 0.85em;
        }
        .msg-content th {
          background: #1A1A1C; color: #F5C518;
          padding: 8px 10px; text-align: left;
          border-bottom: 2px solid #F5C518;
        }
        .msg-content td {
          padding: 7px 10px;
          border-bottom: 1px solid #222;
        }
        .msg-content tr:hover td { background: #161618; }
        .msg-content pre {
          background: #111; border-left: 3px solid #F5C518;
          padding: 12px; border-radius: 4px; overflow-x: auto;
          margin: 8px 0; font-size: 0.82em;
        }
        .msg-content code {
          background: #1E1E20; color: #FFD84D;
          padding: 2px 6px; border-radius: 3px; font-size: 0.88em;
        }
        .msg-content pre code { background: none; padding: 0; }
        .msg-content strong { color: #FFE566; }

        .quick-btn:hover {
          background: #1E1E10 !important;
          border-color: #F5C518 !important;
          transform: translateY(-2px);
          transition: all 0.2s;
        }
        .send-btn:hover:not(:disabled) {
          background: #E6B800 !important;
          transform: scale(1.05);
        }
        .send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .tab-btn { cursor: pointer; transition: all 0.2s; }
        .tab-btn:hover { opacity: 0.8; }
        .clear-btn:hover { color: #FF6B6B !important; }
      `}</style>

      {/* Header */}
      <div style={{
        background: "linear-gradient(180deg, #111111 0%, #0A0A0B 100%)",
        borderBottom: "1px solid #1E1E1E",
        padding: "0 24px",
        position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: "linear-gradient(135deg, #F5C518, #E6A800)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, animation: messages.length > 0 ? "none" : "glow 2s infinite"
            }}>🏆</div>
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: "1.1em", letterSpacing: "-0.02em" }}>
                Product Hunter <span style={{ color: "#F5C518" }}>Colombia</span>
              </div>
              <div style={{ fontSize: "0.72em", color: "#666", letterSpacing: "0.05em" }}>
                MÉTODO IVÁN CAICEDO · DROPI · SHOPIFY
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ display: "flex", gap: 2, background: "#141414", borderRadius: 8, padding: 3 }}>
              {["chat", "analyze"].map(m => (
                <button key={m} className="tab-btn" onClick={() => setMode(m)} style={{
                  padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer",
                  background: mode === m ? "#F5C518" : "transparent",
                  color: mode === m ? "#000" : "#666",
                  fontWeight: 600, fontSize: "0.78em",
                  fontFamily: "'DM Sans', sans-serif",
                }}>
                  {m === "chat" ? "💬 Chat" : "🔍 Analizar"}
                </button>
              ))}
            </div>
            {messages.length > 0 && (
              <button className="clear-btn" onClick={clearChat} style={{
                background: "none", border: "1px solid #2A2A2A", borderRadius: 7,
                color: "#555", padding: "6px 12px", cursor: "pointer",
                fontSize: "0.75em", fontFamily: "'DM Sans', sans-serif",
              }}>Nueva sesión</button>
            )}
          </div>
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, maxWidth: 820, margin: "0 auto", width: "100%", display: "flex", flexDirection: "column" }}>

        {/* Welcome / Quick prompts */}
        {messages.length === 0 && mode === "chat" && (
          <div style={{ padding: "40px 24px 0" }}>
            <div style={{ textAlign: "center", marginBottom: 36 }}>
              <div style={{ fontSize: "3em", marginBottom: 12 }}>🇨🇴</div>
              <h1 style={{
                fontFamily: "'Syne', sans-serif", fontWeight: 800,
                fontSize: "clamp(1.6em, 4vw, 2.2em)", letterSpacing: "-0.03em",
                lineHeight: 1.15, marginBottom: 12,
              }}>
                Encuentra tu próximo<br />
                <span style={{
                  background: "linear-gradient(90deg, #F5C518, #FF9500)",
                  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
                }}>producto ganador</span>
              </h1>
              <p style={{ color: "#555", fontSize: "0.92em", maxWidth: 480, margin: "0 auto" }}>
                IA entrenada con el método Iván Caicedo. Análisis completo con las 7 reglas, márgenes en COP, ángulos de venta y plan de acción.
              </p>
            </div>

            {/* Stats bar */}
            <div style={{
              display: "flex", gap: 1, background: "#111", borderRadius: 12,
              overflow: "hidden", marginBottom: 28, border: "1px solid #1E1E1E"
            }}>
              {[
                { label: "7 Reglas", val: "Validación" },
                { label: "3x", val: "Margen mín." },
                { label: "COD", val: "Contra entrega" },
                { label: "Dropi", val: "Proveedor #1" },
              ].map((s, i) => (
                <div key={i} style={{ flex: 1, padding: "14px 16px", textAlign: "center", borderRight: i < 3 ? "1px solid #1A1A1A" : "none" }}>
                  <div style={{ fontSize: "0.95em", fontWeight: 700, color: "#F5C518", fontFamily: "'Syne', sans-serif" }}>{s.val}</div>
                  <div style={{ fontSize: "0.68em", color: "#444", marginTop: 2, letterSpacing: "0.04em" }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Quick prompts */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {QUICK_PROMPTS.map((p, i) => (
                <button key={i} className="quick-btn" onClick={() => sendMessage(p.text)} style={{
                  background: "#111", border: "1px solid #1E1E1E",
                  borderRadius: 10, padding: "12px 14px", cursor: "pointer",
                  textAlign: "left", color: "#C8C8C8",
                  fontFamily: "'DM Sans', sans-serif",
                }}>
                  <div style={{ fontSize: "1.1em", marginBottom: 4 }}>{p.icon}</div>
                  <div style={{ fontSize: "0.82em", lineHeight: 1.4 }}>{p.text}</div>
                  <div style={{ marginTop: 6, display: "inline-block", background: "#1A1A0A", color: "#F5C518", fontSize: "0.65em", padding: "2px 7px", borderRadius: 4, fontWeight: 600 }}>{p.tag}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Analyze mode */}
        {mode === "analyze" && (
          <div style={{ padding: "40px 24px" }}>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ fontSize: "2.5em", marginBottom: 10 }}>🔍</div>
              <h2 style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: "1.5em", marginBottom: 8 }}>
                Analizar un <span style={{ color: "#F5C518" }}>Producto</span>
              </h2>
              <p style={{ color: "#555", fontSize: "0.88em" }}>
                Ingresa el nombre del producto y recibe un reporte completo con las 7 reglas, márgenes y plan de acción.
              </p>
            </div>
            <div style={{ background: "#111", border: "1px solid #1E1E1E", borderRadius: 14, padding: 24 }}>
              <label style={{ display: "block", fontSize: "0.8em", color: "#666", marginBottom: 8, letterSpacing: "0.05em" }}>
                NOMBRE DEL PRODUCTO
              </label>
              <input
                value={productInput}
                onChange={e => setProductInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && analyzeProduct()}
                placeholder="Ej: Masajeador de cuello, Cortadora de frutas, Cepillo eléctrico..."
                style={{
                  width: "100%", background: "#0A0A0B", border: "1px solid #2A2A2A",
                  borderRadius: 8, padding: "14px 16px", color: "#E8E8E8",
                  fontSize: "0.95em", fontFamily: "'DM Sans', sans-serif",
                  outline: "none", marginBottom: 16,
                }}
              />

              <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                {CATEGORIES.map(cat => (
                  <button key={cat} onClick={() => setProductInput(cat)} style={{
                    background: "#1A1A1A", border: "1px solid #2A2A2A", borderRadius: 6,
                    color: "#666", padding: "5px 10px", cursor: "pointer",
                    fontSize: "0.72em", fontFamily: "'DM Sans', sans-serif",
                    whiteSpace: "nowrap",
                  }}>{cat}</button>
                ))}
              </div>

              <button onClick={analyzeProduct} disabled={!productInput.trim() || loading} style={{
                width: "100%", background: "linear-gradient(135deg, #F5C518, #E6A800)",
                border: "none", borderRadius: 10, padding: "14px",
                color: "#000", fontWeight: 700, fontSize: "0.92em",
                fontFamily: "'Syne', sans-serif", cursor: "pointer",
                letterSpacing: "0.02em",
              }}>
                🚀 ANALIZAR PRODUCTO AHORA
              </button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div style={{ flex: 1, padding: "24px", display: "flex", flexDirection: "column", gap: 16 }}>
          {messages.map((msg, i) => (
            <div key={i} className="msg-bubble" style={{
              display: "flex",
              justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
              gap: 10,
            }}>
              {msg.role === "assistant" && (
                <div style={{
                  width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                  background: "linear-gradient(135deg, #F5C518, #E6A800)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 16, alignSelf: "flex-start", marginTop: 2,
                }}>🏆</div>
              )}
              <div style={{
                maxWidth: msg.role === "user" ? "75%" : "85%",
                background: msg.role === "user" ? "linear-gradient(135deg, #1E1A00, #2A2200)" : "#111",
                border: msg.role === "user" ? "1px solid #3A3000" : "1px solid #1E1E1E",
                borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "4px 16px 16px 16px",
                padding: "12px 16px",
              }}>
                {msg.role === "user" ? (
                  <p style={{ fontSize: "0.9em", lineHeight: 1.6, color: "#E8E0B0" }}>{msg.content}</p>
                ) : (
                  <div className="msg-content" style={{ fontSize: "0.88em" }}
                    dangerouslySetInnerHTML={{ __html: formatMessage(msg.content) }}
                  />
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="msg-bubble" style={{ display: "flex", gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                background: "linear-gradient(135deg, #F5C518, #E6A800)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
              }}>🏆</div>
              <div style={{ background: "#111", border: "1px solid #1E1E1E", borderRadius: "4px 16px 16px 16px" }}>
                <TypingDots />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        {mode === "chat" && (
          <div style={{
            padding: "16px 24px 24px",
            borderTop: "1px solid #141414",
            background: "linear-gradient(0deg, #0A0A0B 60%, transparent)",
            position: "sticky", bottom: 0,
          }}>
            <div style={{
              display: "flex", gap: 10,
              background: "#111", border: "1px solid #1E1E1E",
              borderRadius: 14, padding: "8px 8px 8px 16px",
              transition: "border-color 0.2s",
            }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Pregunta sobre productos, nichos, márgenes, ángulos de venta..."
                rows={1}
                style={{
                  flex: 1, background: "none", border: "none", outline: "none",
                  color: "#E8E8E8", fontSize: "0.9em", resize: "none",
                  fontFamily: "'DM Sans', sans-serif", lineHeight: 1.5,
                  maxHeight: 120, paddingTop: 8,
                }}
              />
              <button
                className="send-btn"
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                style={{
                  width: 42, height: 42, borderRadius: 10, border: "none",
                  background: "linear-gradient(135deg, #F5C518, #E6A800)",
                  cursor: "pointer", display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: 18, flexShrink: 0,
                  transition: "all 0.2s", alignSelf: "flex-end",
                }}
              >→</button>
            </div>
            <div style={{ textAlign: "center", marginTop: 10, fontSize: "0.7em", color: "#333" }}>
              Basado en el Método Iván Caicedo · Solo educativo · Valida siempre con datos reales
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
