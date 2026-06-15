import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

function Home() {
    const canvasRef = useRef(null)
    const navigate = useNavigate()
    const [lighthouseHovered, setLighthouseHovered] = useState(false)
    const hoveredRef = useRef(false)
    const beamAngleRef = useRef(-60)
    const beamDirectionRef = useRef(1)
    // const scaleRef = useRef(1)

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationId
        let particles = []
        let animalSilhouettes = []

        const resize = () => {
            canvas.width = window.innerWidth
            canvas.height = window.innerHeight
        }

        // ── Fireflies ──
        const createParticles = () => {
            particles = []
            for (let i = 0; i < 80; i++) {
                particles.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    radius: Math.random() * 3 + 1,
                    speedX: (Math.random() - 0.5) * 0.4,
                    speedY: (Math.random() - 0.5) * 0.4,
                    opacity: Math.random() * 0.8 + 0.2,
                    pulseSpeed: Math.random() * 0.03 + 0.01,
                    pulseOffset: Math.random() * Math.PI * 2,
                    glowSize: Math.random() * 8 + 4,
                })
            }
        }

        // ── Animal silhouettes ──
        const createAnimal = () => {
            const types = ['fox', 'deer', 'rabbit']
            return {
                type: types[Math.floor(Math.random() * types.length)],
                x: Math.random() > 0.5 ? -100 : canvas.width + 100,
                y: canvas.height * 0.75 + Math.random() * canvas.height * 0.1,
                speed: (Math.random() * 0.3 + 0.1) * (Math.random() > 0.5 ? 1 : -1),
                scale: Math.random() * 0.5 + 0.3,
                opacity: Math.random() * 0.12 + 0.04,
            }
        }

        const drawFox = (ctx, scale) => {
            ctx.scale(scale, scale)
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(30, -15)
            ctx.lineTo(50, -12)
            ctx.lineTo(60, 0)
            ctx.lineTo(50, 0)
            ctx.lineTo(45, -8)
            ctx.lineTo(30, -8)
            ctx.lineTo(20, 0)
            ctx.closePath()
            ctx.moveTo(30, -15)
            ctx.lineTo(25, -25)
            ctx.lineTo(32, -18)
            ctx.moveTo(45, -12)
            ctx.lineTo(42, -22)
            ctx.lineTo(48, -15)
        }

        const drawDeer = (ctx, scale) => {
            ctx.scale(scale, scale)
            ctx.beginPath()
            ctx.ellipse(0, -10, 20, 12, 0, 0, Math.PI * 2)
            ctx.moveTo(0, -22)
            ctx.lineTo(0, -40)
            ctx.moveTo(-5, -30)
            ctx.lineTo(-15, -45)
            ctx.lineTo(-10, -50)
            ctx.moveTo(5, -30)
            ctx.lineTo(15, -45)
            ctx.lineTo(10, -50)
            ctx.moveTo(-15, 0)
            ctx.lineTo(-15, 20)
            ctx.moveTo(-5, 0)
            ctx.lineTo(-5, 20)
            ctx.moveTo(5, 0)
            ctx.lineTo(5, 20)
            ctx.moveTo(15, 0)
            ctx.lineTo(15, 20)
        }

        const drawRabbit = (ctx, scale) => {
            ctx.scale(scale, scale)
            ctx.beginPath()
            ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2)
            ctx.moveTo(-5, -10)
            ctx.ellipse(-5, -20, 3, 12, -0.2, 0, Math.PI * 2)
            ctx.moveTo(5, -10)
            ctx.ellipse(5, -20, 3, 12, 0.2, 0, Math.PI * 2)
            ctx.moveTo(-12, 2)
            ctx.lineTo(-25, 0)
            ctx.moveTo(-12, 5)
            ctx.lineTo(-25, 5)
        }

        // ── Paw prints ──
        const drawPawPrints = () => {
            const positions = [
                { x: 0.08, y: 0.88 }, { x: 0.12, y: 0.82 },
                { x: 0.85, y: 0.72 }, { x: 0.89, y: 0.78 },
                { x: 0.55, y: 0.92 }, { x: 0.59, y: 0.86 },
                { x: 0.25, y: 0.75 }, { x: 0.29, y: 0.81 },
            ]
            positions.forEach(({ x, y }) => {
                const px = x * canvas.width
                const py = y * canvas.height
                ctx.save()
                ctx.globalAlpha = 0.05
                ctx.fillStyle = '#86efac'
                ctx.beginPath()
                ctx.ellipse(px, py, 10, 12, 0, 0, Math.PI * 2)
                ctx.fill()
                const toes = [
                    { dx: -8, dy: -12 }, { dx: -2, dy: -15 },
                    { dx: 5, dy: -14 }, { dx: 11, dy: -10 },
                ]
                toes.forEach(({ dx, dy }) => {
                    ctx.beginPath()
                    ctx.ellipse(px + dx, py + dy, 4, 5, 0, 0, Math.PI * 2)
                    ctx.fill()
                })
                ctx.restore()
            })
        }

        // ── Lighthouse beam on canvas ──
        const drawBeam = () => {
            if (!hoveredRef.current) return

            const lx = canvas.width / 2
            const ly = 52 // top of lantern room, hidden behind lighthouse body

            beamAngleRef.current += 0.4 * beamDirectionRef.current
            if (beamAngleRef.current > 150) beamDirectionRef.current = -1
            if (beamAngleRef.current < -150) beamDirectionRef.current = 1

            const angle = (beamAngleRef.current * Math.PI) / 180

            const beamLength = Math.sqrt(
                canvas.width * canvas.width + canvas.height * canvas.height
            ) * 1.2 // guaranteed to reach every corner

            ctx.save()
            ctx.translate(lx, ly)
            ctx.rotate(angle + Math.PI / 2)

            // Clip so beam origin starts behind lighthouse — offset start by 30px
            ctx.beginPath()
            ctx.rect(30, -canvas.height * 2, beamLength, canvas.height * 4)
            ctx.clip()

            // Wide outer glow
            const outerGradient = ctx.createLinearGradient(0, 0, beamLength, 0)
            outerGradient.addColorStop(0, 'rgba(255,251,180,0.22)')
            outerGradient.addColorStop(0.4, 'rgba(255,251,180,0.07)')
            outerGradient.addColorStop(1, 'rgba(255,251,180,0)')

            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(beamLength, -beamLength * 0.28)
            ctx.lineTo(beamLength, beamLength * 0.28)
            ctx.closePath()
            ctx.fillStyle = outerGradient
            ctx.fill()

            // Mid beam
            const midGradient = ctx.createLinearGradient(0, 0, beamLength, 0)
            midGradient.addColorStop(0, 'rgba(255,251,180,0.32)')
            midGradient.addColorStop(0.5, 'rgba(255,251,180,0.08)')
            midGradient.addColorStop(1, 'rgba(255,251,180,0)')

            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(beamLength, -beamLength * 0.1)
            ctx.lineTo(beamLength, beamLength * 0.1)
            ctx.closePath()
            ctx.fillStyle = midGradient
            ctx.fill()

            // Bright core
            const coreGradient = ctx.createLinearGradient(0, 0, beamLength, 0)
            coreGradient.addColorStop(0, 'rgba(255,255,220,0.55)')
            coreGradient.addColorStop(0.5, 'rgba(255,255,220,0.12)')
            coreGradient.addColorStop(1, 'rgba(255,255,220,0)')

            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(beamLength, -beamLength * 0.03)
            ctx.lineTo(beamLength, beamLength * 0.03)
            ctx.closePath()
            ctx.fillStyle = coreGradient
            ctx.fill()

            ctx.restore()
        }

        // ── Main draw loop ──
        const draw = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height)

            drawPawPrints()
            drawBeam()

            // Fireflies
            const now = Date.now() * 0.001
            particles.forEach((p) => {
                const pulse = Math.sin(now * p.pulseSpeed * 60 + p.pulseOffset) * 0.5 + 0.5
                const currentOpacity = p.opacity * (0.4 + pulse * 0.6)
                const currentRadius = p.radius * (0.7 + pulse * 0.5)

                const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.glowSize)
                glow.addColorStop(0, `rgba(134,239,172,${currentOpacity * 0.6})`)
                glow.addColorStop(1, 'rgba(134,239,172,0)')
                ctx.beginPath()
                ctx.arc(p.x, p.y, p.glowSize, 0, Math.PI * 2)
                ctx.fillStyle = glow
                ctx.fill()

                ctx.beginPath()
                ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2)
                ctx.fillStyle = `rgba(220,255,220,${currentOpacity})`
                ctx.fill()

                p.x += p.speedX
                p.y += p.speedY
                if (p.x < 0) p.x = canvas.width
                if (p.x > canvas.width) p.x = 0
                if (p.y < 0) p.y = canvas.height
                if (p.y > canvas.height) p.y = 0
            })

            // Animal silhouettes
            animalSilhouettes.forEach((a, i) => {
                ctx.save()
                ctx.translate(a.x, a.y)
                ctx.globalAlpha = a.opacity
                ctx.strokeStyle = 'rgba(134,239,172,0.9)'
                ctx.lineWidth = 1
                if (a.type === 'fox') drawFox(ctx, a.scale)
                else if (a.type === 'deer') drawDeer(ctx, a.scale)
                else drawRabbit(ctx, a.scale)
                ctx.stroke()
                ctx.restore()
                a.x += a.speed
                if (a.x > canvas.width + 150 || a.x < -150) {
                    animalSilhouettes.splice(i, 1)
                }
            })
            if (animalSilhouettes.length < 2 && Math.random() < 0.002) {
                animalSilhouettes.push(createAnimal())
            }

            animationId = requestAnimationFrame(draw)
        }

        resize()
        createParticles()
        draw()
        window.addEventListener('resize', () => { resize(); createParticles() })

        return () => {
            cancelAnimationFrame(animationId)
            window.removeEventListener('resize', resize)
        }
    }, [])

    // Keep ref in sync with state
    useEffect(() => {
        hoveredRef.current = lighthouseHovered
    }, [lighthouseHovered])

    return (
        <div className="relative min-h-screen bg-stone-950 overflow-hidden">
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=JetBrains+Mono:wght@300;400&family=Inter:wght@300;400&display=swap');
        .font-playfair { font-family: 'Playfair Display', serif; }
        .font-mono-jb { font-family: 'JetBrains Mono', monospace; }
        .font-inter { font-family: 'Inter', sans-serif; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes lanternPulse {
          0%, 100% { filter: drop-shadow(0 0 6px rgba(255,251,180,0.8)); }
          50% { filter: drop-shadow(0 0 16px rgba(255,251,180,1)); }
        }
        .animate-fade-up { animation: fadeUp 0.9s ease forwards; }
        .animate-fade-up-delay-1 { animation: fadeUp 0.9s ease 0.2s forwards; opacity: 0; }
        .animate-fade-up-delay-2 { animation: fadeUp 0.9s ease 0.4s forwards; opacity: 0; }
        .animate-fade-up-delay-3 { animation: fadeUp 0.9s ease 0.6s forwards; opacity: 0; }
        .animate-fade-up-delay-4 { animation: fadeUp 0.9s ease 0.8s forwards; opacity: 0; }
        .animate-pulse-slow { animation: pulse-slow 3s ease-in-out infinite; }
        .lantern-glow { animation: lanternPulse 2s ease-in-out infinite; }
        .lighthouse-wrap { transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1); }
        .lighthouse-wrap:hover { transform: scale(1.35); }
        .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(217,119,6,0.4); }
      `}</style>

            {/* Canvas */}
            <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full"
                style={{ zIndex: 0 }}
            />

            {/* Gradient overlay */}
            <div className="absolute inset-0" style={{
                background: 'radial-gradient(ellipse at 20% 50%, rgba(20,83,45,0.35) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(6,78,59,0.25) 0%, transparent 50%)',
                zIndex: 1,
            }} />

            {/* ── Lighthouse SVG — top centre ── */}
            <div
                className="absolute lighthouse-wrap cursor-pointer"
                style={{
                    top: '12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 3,
                }}
                onMouseEnter={() => setLighthouseHovered(true)}
                onMouseLeave={() => setLighthouseHovered(false)}
            >
                <svg
                    width="64"
                    height="120"
                    viewBox="0 0 64 120"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    {/* Base platform */}
                    <rect x="8" y="108" width="48" height="8" rx="2" fill="#57534e" />
                    <rect x="4" y="112" width="56" height="4" rx="2" fill="#44403c" />

                    {/* Tower body */}
                    <path d="M20 108 L18 60 L46 60 L44 108Z" fill="#78716c" />

                    {/* Red stripe bands */}
                    <path d="M18.8 95 L45.2 95 L44.8 88 L19.2 88Z" fill="#dc2626" opacity="0.85" />
                    <path d="M19.8 75 L44.2 75 L43.8 68 L20.2 68Z" fill="#dc2626" opacity="0.85" />

                    {/* Balcony */}
                    <rect x="14" y="58" width="36" height="4" rx="1" fill="#57534e" />
                    <rect x="16" y="54" width="2" height="6" fill="#44403c" />
                    <rect x="22" y="54" width="2" height="6" fill="#44403c" />
                    <rect x="28" y="54" width="2" height="6" fill="#44403c" />
                    <rect x="34" y="54" width="2" height="6" fill="#44403c" />
                    <rect x="40" y="54" width="2" height="6" fill="#44403c" />
                    <rect x="46" y="54" width="2" height="6" fill="#44403c" />

                    {/* Lantern room */}
                    <rect x="18" y="36" width="28" height="20" rx="2" fill="#44403c" />
                    <rect x="20" y="38" width="24" height="16" rx="1"
                          fill={lighthouseHovered ? 'rgba(255,251,180,0.95)' : 'rgba(255,251,180,0.25)'}
                          className={lighthouseHovered ? 'lantern-glow' : ''}
                    />

                    {/* Lantern room windows */}
                    <rect x="22" y="40" width="6" height="12" rx="1"
                          fill={lighthouseHovered ? 'rgba(255,240,100,0.9)' : 'rgba(255,251,180,0.15)'} />
                    <rect x="30" y="40" width="6" height="12" rx="1"
                          fill={lighthouseHovered ? 'rgba(255,240,100,0.9)' : 'rgba(255,251,180,0.15)'} />
                    <rect x="38" y="40" width="4" height="12" rx="1"
                          fill={lighthouseHovered ? 'rgba(255,240,100,0.9)' : 'rgba(255,251,180,0.15)'} />

                    {/* Roof */}
                    <path d="M16 36 L32 18 L48 36Z" fill="#57534e" />
                    <path d="M18 36 L32 20 L46 36Z" fill="#6b7280" />

                    {/* Top light point */}
                    <circle cx="32" cy="16" r="4"
                            fill={lighthouseHovered ? '#fef08a' : '#78716c'}
                            style={lighthouseHovered ? {
                                filter: 'drop-shadow(0 0 8px rgba(255,251,180,1))'
                            } : {}}
                    />

                    {/* Hover glow around lantern room */}
                    {lighthouseHovered && (
                        <ellipse cx="32" cy="46" rx="20" ry="14"
                                 fill="rgba(255,251,180,0.15)"
                                 style={{ filter: 'blur(4px)' }}
                        />
                    )}
                </svg>

                {/* Hover label */}
                {lighthouseHovered && (
                    <div style={{
                        position: 'absolute',
                        bottom: '-22px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        whiteSpace: 'nowrap',
                    }}>
            <span style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: '9px',
                color: 'rgba(255,251,180,0.6)',
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
            }}>
              WildWatch Beacon
            </span>
                    </div>
                )}
            </div>

            {/* Nav */}
            <nav
                className="relative flex items-center justify-between px-8 py-6"
                style={{ zIndex: 2 }}
            >
                <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse-slow" />
                    <span className="font-mono-jb text-green-400 text-sm tracking-widest uppercase">
            WildWatch
          </span>
                </div>
            </nav>

            {/* Hero */}
            <main
                className="relative flex flex-col items-center justify-center min-h-screen px-6 text-center"
                style={{ zIndex: 2, marginTop: '-80px' }}
            >
                {/* Status pill */}
                <div className="animate-fade-up mb-8">
          <span className="font-mono-jb text-xs text-amber-400 border border-amber-400/30 bg-amber-400/5 px-4 py-2 rounded-full tracking-widest uppercase">
            ● System Active — UK Wildlife Incident Network
          </span>
                </div>

                {/* Headline */}
                <h1
                    className="font-playfair text-white animate-fade-up-delay-1 leading-none tracking-tight"
                    style={{ fontSize: 'clamp(3rem, 8vw, 7rem)', maxWidth: '900px' }}
                >
                    Every second
                    <br />
                    <span style={{ color: '#86efac' }}>matters</span> to
                    <br />
                    wildlife.
                </h1>

                {/* Subheading */}
                <p
                    className="font-inter text-stone-400 animate-fade-up-delay-2 mt-8 leading-relaxed"
                    style={{ fontSize: 'clamp(1rem, 2vw, 1.2rem)', maxWidth: '520px', fontWeight: 300 }}
                >
                    Report injured animals, wildlife crime, and habitat damage.
                    Your report reaches the right responder — immediately.
                </p>

                {/* CTA */}
                <div className="mt-12 animate-fade-up-delay-3">
                    <button
                        onClick={() => navigate('/report')}
                        className="btn-primary font-inter px-12 py-4 rounded-sm text-stone-950 transition-all duration-200"
                        style={{
                            background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                            fontSize: '0.95rem',
                            letterSpacing: '0.02em',
                        }}
                    >
                        Report an Incident
                    </button>
                </div>

                {/* Stats strip */}
                <div className="animate-fade-up-delay-4 mt-20 flex gap-12 text-center">
                    {[
                        { value: '< 2min', label: 'Avg. triage time' },
                        { value: '94%', label: 'Species ID accuracy' },
                        { value: '3 AI layers', label: 'Incident analysis' },
                    ].map((stat) => (
                        <div key={stat.label}>
                            <div className="font-playfair text-white" style={{ fontSize: '1.8rem' }}>
                                {stat.value}
                            </div>
                            <div className="font-mono-jb text-stone-500 text-xs tracking-wider uppercase mt-1">
                                {stat.label}
                            </div>
                        </div>
                    ))}
                </div>
            </main>

            {/* Bottom strip */}
            <div
                className="absolute bottom-0 left-0 right-0 px-8 py-4 flex justify-between items-center"
                style={{ zIndex: 2 }}
            >
        <span className="font-mono-jb text-stone-600 text-xs tracking-wider">
          Protected under Wildlife & Countryside Act 1981
        </span>
                <span className="font-mono-jb text-stone-600 text-xs tracking-wider">
          v0.1.0-mvp
        </span>
            </div>
        </div>
    )
}

export default Home