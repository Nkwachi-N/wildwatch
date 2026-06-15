import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

const TOTAL_STEPS = 4

const INCIDENT_TYPES = [
    'Injured Animal',
    'Suspected Wildlife Crime',
    'Habitat Damage',
    'Protected Species Sighting',
    'Other',
]

const URGENCY_LEVELS = [
    { value: 'low', label: 'Low', description: 'Not in immediate danger' },
    { value: 'medium', label: 'Medium', description: 'Needs attention soon' },
    { value: 'high', label: 'High', description: 'Urgent — immediate response needed' },
]



// ─── Confirmation Screen ───────────────────────────────────────────────────
function ConfirmationScreen({ incidentId, email, anonymous }) {
    const navigate = useNavigate()

    return (
        <div className="min-h-screen flex items-center justify-center px-6 py-20"
             style={{ background: 'linear-gradient(135deg, #fdf6ec 0%, #fef9f0 100%)' }}>
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=JetBrains+Mono:wght@300;400&family=Inter:wght@300;400;500&display=swap');
        .font-playfair { font-family: 'Playfair Display', serif; }
        .font-mono-jb { font-family: 'JetBrains Mono', monospace; }
        .font-inter { font-family: 'Inter', sans-serif; }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-scale-in { animation: scaleIn 0.5s ease forwards; }
        .animate-fade-up-1 { animation: fadeUp 0.6s ease 0.3s forwards; opacity: 0; }
        .animate-fade-up-2 { animation: fadeUp 0.6s ease 0.5s forwards; opacity: 0; }
        .animate-fade-up-3 { animation: fadeUp 0.6s ease 0.7s forwards; opacity: 0; }
        .animate-fade-up-4 { animation: fadeUp 0.6s ease 0.9s forwards; opacity: 0; }
      `}</style>

            <div className="max-w-lg w-full text-center">
                {/* Success icon */}
                <div className="animate-scale-in w-24 h-24 rounded-full mx-auto mb-8 flex items-center justify-center"
                     style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}>
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                        <path d="M5 13l4 4L19 7" stroke="white" strokeWidth="2.5"
                              strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </div>

                {/* Heading */}
                <h1 className="font-playfair text-stone-800 animate-fade-up-1"
                    style={{ fontSize: '2.4rem', lineHeight: 1.2 }}>
                    Report received.
                    <br />
                    <span style={{ color: '#d97706' }}>Thank you.</span>
                </h1>

                {/* Incident ID */}
                <div className="animate-fade-up-2 mt-8 inline-block px-6 py-4 rounded-sm border border-amber-200 bg-amber-50">
                    <p className="font-mono-jb text-xs text-stone-400 tracking-widest uppercase mb-2">
                        Your Incident ID
                    </p>
                    <p className="font-mono-jb text-2xl text-stone-800 tracking-wider">
                        {incidentId}
                    </p>
                    <p className="font-inter text-xs text-stone-400 mt-2" style={{ fontWeight: 300 }}>
                        Keep this for your records
                    </p>
                </div>

                {/* Email / anonymous message */}
                <div className="animate-fade-up-3 mt-8">
                    {anonymous ? (
                        <p className="font-inter text-stone-500 leading-relaxed" style={{ fontWeight: 300 }}>
                            Your report has been received anonymously.
                            <br />No personal data was stored.
                        </p>
                    ) : email ? (
                        <p className="font-inter text-stone-500 leading-relaxed" style={{ fontWeight: 300 }}>
                            We'll send updates to{' '}
                            <span className="text-amber-600 font-mono-jb text-sm">{email}</span>
                            <br />as your report is reviewed and actioned.
                        </p>
                    ) : (
                        <p className="font-inter text-stone-500 leading-relaxed" style={{ fontWeight: 300 }}>
                            Your report is in the system and will be reviewed shortly.
                        </p>
                    )}
                </div>

                {/* What happens next */}
                <div className="animate-fade-up-3 mt-8 text-left rounded-sm border border-stone-200 bg-white p-6">
                    <p className="font-mono-jb text-xs text-stone-400 tracking-widest uppercase mb-4">
                        What happens next
                    </p>
                    {[
                        'Our AI analyses your report for urgency and species identification',
                        'A triage officer reviews the classification',
                        'A field responder is assigned and dispatched',
                    ].map((step, i) => (
                        <div key={i} className="flex gap-4 mb-3 last:mb-0">
              <span className="font-mono-jb text-amber-500 text-sm mt-0.5">
                {String(i + 1).padStart(2, '0')}
              </span>
                            <p className="font-inter text-stone-600 text-sm leading-relaxed"
                               style={{ fontWeight: 300 }}>
                                {step}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Actions */}
                <div className="animate-fade-up-4 mt-10 flex flex-col sm:flex-row gap-4 justify-center">
                    <button
                        onClick={() => window.location.reload()}
                        className="font-inter px-8 py-3 rounded-sm text-white transition-all duration-200 hover:-translate-y-0.5"
                        style={{
                            background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                            fontSize: '0.9rem',
                        }}
                    >
                        Report Another Incident
                    </button>
                    <button
                        onClick={() => navigate('/')}
                        className="font-inter px-8 py-3 rounded-sm text-stone-600 border border-stone-300 hover:border-stone-400 transition-all duration-200 hover:-translate-y-0.5"
                        style={{ fontSize: '0.9rem', fontWeight: 300 }}
                    >
                        Back to Home
                    </button>
                </div>
            </div>
        </div>
    )
}

// ─── Step Indicator ────────────────────────────────────────────────────────
function StepIndicator({ current, total }) {
    return (
        <div className="flex items-center gap-2 mb-10">
            {Array.from({ length: total }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                    <div
                        className="rounded-full transition-all duration-300"
                        style={{
                            width: i + 1 === current ? '24px' : '8px',
                            height: '8px',
                            background: i + 1 <= current ? '#d97706' : '#e7e5e4',
                        }}
                    />
                </div>
            ))}
            <span className="font-mono-jb text-xs text-stone-400 ml-2 tracking-wider">
        {current} / {total}
      </span>
        </div>
    )
}

// ─── Main Component ────────────────────────────────────────────────────────
function ReportIncident() {
    const navigate = useNavigate()
    const fileInputRef = useRef(null)

    const [step, setStep] = useState(1)
    const [submitted, setSubmitted] = useState(false)
    const [incidentId, setIncidentId] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState(null)



    const [form, setForm] = useState({
        photo: null,
        photoPreview: null,
        description: '',
        locationMethod: 'type',
        locationText: '',
        locationCoords: null,
        incidentType: '',
        urgency: '',
        anonymous: false,
        wantsUpdates: false,
        name: '',
        email: '',
    })

    const update = (field, value) => setForm((f) => ({ ...f, [field]: value }))

    const handlePhoto = (e) => {
        const file = e.target.files[0]
        if (!file) return
        update('photo', file)
        update('photoPreview', URL.createObjectURL(file))
    }

    const handleGPS = () => {
        if (!navigator.geolocation) return
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                update('locationCoords', {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                })
                update('locationMethod', 'gps')
            },
            () => alert('Could not access location. Please type it instead.')
        )
    }

    const handleSubmit = async () => {
        setSubmitting(true)

        try {
            const formData = new FormData()

            if (form.photo) formData.append('photo', form.photo)
            if (form.description) formData.append('description', form.description)
            if (form.locationText) formData.append('locationText', form.locationText)
            if (form.locationCoords) {
                formData.append('locationLat', form.locationCoords.lat)
                formData.append('locationLng', form.locationCoords.lng)
            }
            formData.append('incidentType', form.incidentType)
            formData.append('urgency', form.urgency)
            formData.append('anonymous', form.anonymous)
            formData.append('wantsUpdates', form.wantsUpdates)
            if (form.name) formData.append('reporterName', form.name)
            if (form.email) formData.append('reporterEmail', form.email)

            const response = await fetch('http://localhost:3001/api/incidents', {
                method: 'POST',
                body: formData,
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Submission failed')
            }

            setIncidentId(data.incidentId)
            setSubmitted(true)

        } catch (err) {
            setSubmitError(err.message)
        } finally {
            setSubmitting(false)
        }
    }

    const MIN_DESCRIPTION = 10
    const MIN_LOCATION = 5

    const canNext = () => {
        if (step === 1) return form.photo !== null || form.description.trim().length >= MIN_DESCRIPTION
        if (step === 2) return form.locationText.trim().length >= MIN_LOCATION || form.locationCoords !== null
        if (step === 3) return form.incidentType && form.urgency
        return true
    }

    if (submitted) {
        return (
            <ConfirmationScreen
                incidentId={incidentId}
                email={form.wantsUpdates ? form.email : null}
                anonymous={form.anonymous}
            />
        )
    }

    return (
        <div className="min-h-screen px-6 py-12"
             style={{ background: 'linear-gradient(135deg, #fdf6ec 0%, #fef9f0 100%)' }}>
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=JetBrains+Mono:wght@300;400&family=Inter:wght@300;400;500&display=swap');
        .font-playfair { font-family: 'Playfair Display', serif; }
        .font-mono-jb { font-family: 'JetBrains Mono', monospace; }
        .font-inter { font-family: 'Inter', sans-serif; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .step-enter { animation: fadeUp 0.4s ease forwards; }
        .upload-zone:hover { border-color: #d97706; background: #fffbf0; }
        .urgency-card:hover { border-color: #d97706; }
        .type-pill:hover { border-color: #d97706; color: #d97706; }
      `}</style>

            {/* Nav */}
            <nav className="max-w-xl mx-auto flex items-center justify-between mb-12">
                <button
                    onClick={() => navigate('/')}
                    className="font-mono-jb text-xs text-stone-400 hover:text-stone-600 transition-colors tracking-wider uppercase"
                >
                    ← WildWatch
                </button>
                <span className="font-mono-jb text-xs text-stone-300 tracking-wider uppercase">
          Incident Report
        </span>
            </nav>

            <div className="max-w-xl mx-auto">
                <StepIndicator current={step} total={TOTAL_STEPS} />

                {/* ── Step 1: Photo ── */}
                {step === 1 && (
                    <div className="step-enter">
                        <h2 className="font-playfair text-stone-800 mb-2"
                            style={{ fontSize: '2rem' }}>
                            Tell us what happened.
                        </h2>

                        {/* Either/or instruction */}
                        <div className="flex items-start gap-3 mb-6 px-4 py-3 rounded-sm border border-amber-200 bg-amber-50">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"
                                 className="flex-shrink-0 mt-0.5">
                                <circle cx="8" cy="8" r="7" stroke="#d97706" strokeWidth="1.5" />
                                <path d="M8 5v4M8 11v.5" stroke="#d97706" strokeWidth="1.5"
                                      strokeLinecap="round" />
                            </svg>
                            <p className="font-inter text-xs text-amber-700 leading-relaxed"
                               style={{ fontWeight: 400 }}>
                                Upload a photo, describe what you saw, or both —
                                <strong> at least one is required</strong> to continue.
                            </p>
                        </div>

                        {/* Photo upload */}
                        {form.photoPreview ? (
                            <div className="relative rounded-sm overflow-hidden mb-4"
                                 style={{ height: '220px' }}>
                                <img src={form.photoPreview} alt="Preview"
                                     className="w-full h-full object-cover" />
                                <button
                                    onClick={() => { update('photo', null); update('photoPreview', null) }}
                                    className="absolute top-3 right-3 bg-black/50 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-black/70 transition-colors text-lg leading-none"
                                >
                                    ×
                                </button>
                                <div className="absolute bottom-3 left-3">
          <span className="font-mono-jb text-xs text-white bg-black/50 px-3 py-1 rounded-full tracking-wider">
            ✓ Photo added
          </span>
                                </div>
                            </div>
                        ) : (
                            <div
                                className="upload-zone border-2 border-dashed border-stone-300 rounded-sm p-8 text-center cursor-pointer transition-all duration-200 mb-4"
                                onClick={() => fileInputRef.current.click()}
                            >
                                <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-3">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"
                                              stroke="#d97706" strokeWidth="1.5" strokeLinecap="round"
                                              strokeLinejoin="round" />
                                    </svg>
                                </div>
                                <p className="font-inter text-stone-500 text-sm mb-1">
                                    Tap to upload a photo
                                </p>
                                <p className="font-mono-jb text-stone-300 text-xs">
                                    JPG, PNG, HEIC up to 10MB
                                </p>
                            </div>
                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handlePhoto}
                        />

                        {/* Divider */}
                        <div className="flex items-center gap-3 my-4">
                            <div className="flex-1 h-px bg-stone-200" />
                            <span className="font-mono-jb text-xs text-stone-300 tracking-widest uppercase">
        or
      </span>
                            <div className="flex-1 h-px bg-stone-200" />
                        </div>

                        {/* Description */}
                        <textarea
                            value={form.description}
                            onChange={(e) => update('description', e.target.value)}
                            placeholder="Describe what you saw — the animal's condition, behaviour, what was happening around it. Any detail helps..."
                            rows={5}
                            className="w-full font-inter text-stone-700 bg-white border border-stone-200 rounded-sm px-5 py-4 text-sm leading-relaxed resize-none focus:outline-none focus:border-amber-400 transition-colors"
                            style={{ fontWeight: 300 }}
                        />

                        {/* Live validation feedback */}
                        <div className="flex items-center justify-between mt-2">
                            <p className="font-inter text-xs"
                               style={{
                                   color: canNext() ? '#16a34a' : '#a8a29e',
                                   fontWeight: 300,
                               }}>
                                {canNext()
                                    ? '✓ Good to go — you can continue'
                                    : form.description.trim().length > 0 && form.description.trim().length < MIN_DESCRIPTION
                                        ? `Description too short — at least ${MIN_DESCRIPTION} characters needed`
                                        : 'Add a photo or description to continue'}
                            </p>
                            <p className="font-mono-jb text-xs text-stone-300">
                                {form.description.length} chars
                            </p>
                        </div>
                    </div>
                )}


                {/* ── Step 2: Location ── */}
                {step === 2 && (
                    <div className="step-enter">
                        <h2 className="font-playfair text-stone-800 mb-2"
                            style={{ fontSize: '2rem' }}>
                            Where did this happen?
                        </h2>
                        <p className="font-inter text-stone-400 mb-8 text-sm" style={{ fontWeight: 300 }}>
                            Help responders reach the right place. Share your location or
                            describe it — whichever you're comfortable with. Optional.
                        </p>

                        {/* Toggle */}
                        <div className="flex gap-3 mb-6">
                            {[
                                { method: 'type', label: 'Type location' },
                                { method: 'gps', label: 'Share GPS' },
                            ].map(({ method, label }) => (
                                <button
                                    key={method}
                                    onClick={() => {
                                        update('locationMethod', method)
                                        if (method === 'gps') handleGPS()
                                    }}
                                    className="font-mono-jb text-xs px-5 py-3 rounded-sm border transition-all duration-200"
                                    style={{
                                        borderColor: form.locationMethod === method ? '#d97706' : '#e7e5e4',
                                        color: form.locationMethod === method ? '#d97706' : '#a8a29e',
                                        background: form.locationMethod === method ? '#fffbf0' : 'white',
                                    }}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {form.locationMethod === 'type' ? (
                            <input
                                type="text"
                                value={form.locationText}
                                onChange={(e) => update('locationText', e.target.value)}
                                placeholder="e.g. Near Loch Lomond, Scottish Highlands / B4093 roadside, Worcestershire"
                                className="w-full font-inter text-stone-700 bg-white border border-stone-200 rounded-sm px-5 py-4 text-sm focus:outline-none focus:border-amber-400 transition-colors"
                                style={{ fontWeight: 300 }}
                            />
                        ) : form.locationCoords ? (
                            <div className="bg-green-50 border border-green-200 rounded-sm px-5 py-4 flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-green-400" />
                                <div>
                                    <p className="font-mono-jb text-xs text-green-700 tracking-wider">
                                        GPS CAPTURED
                                    </p>
                                    <p className="font-mono-jb text-xs text-green-500 mt-1">
                                        {form.locationCoords.lat.toFixed(5)}, {form.locationCoords.lng.toFixed(5)}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-amber-50 border border-amber-200 rounded-sm px-5 py-4">
                                <p className="font-inter text-sm text-amber-700" style={{ fontWeight: 300 }}>
                                    Requesting location access...
                                </p>
                            </div>
                        )}

                        {form.locationMethod === 'type' && form.locationText.trim().length > 0 && form.locationText.trim().length < MIN_LOCATION && (
                            <p className="font-inter text-xs mt-2" style={{ color: '#a8a29e', fontWeight: 300 }}>
                                Location too short — please be a bit more specific (at least {MIN_LOCATION} characters)
                            </p>
                        )}

                        <p className="font-inter text-xs text-stone-300 mt-4" style={{ fontWeight: 300 }}>
                            Location data is only used to dispatch the nearest available responder.
                        </p>
                    </div>
                )}

                {/* ── Step 4: Type + Urgency ── */}
                {step === 3 && (
                    <div className="step-enter">
                        <h2 className="font-playfair text-stone-800 mb-2"
                            style={{ fontSize: '2rem' }}>
                            What kind of incident?
                        </h2>
                        <p className="font-inter text-stone-400 mb-8 text-sm" style={{ fontWeight: 300 }}>
                            Help us categorise and prioritise your report.
                        </p>

                        {/* Incident type */}
                        <p className="font-mono-jb text-xs text-stone-400 tracking-widest uppercase mb-3">
                            Incident Type
                        </p>
                        <div className="flex flex-wrap gap-2 mb-8">
                            {INCIDENT_TYPES.map((type) => (
                                <button
                                    key={type}
                                    onClick={() => update('incidentType', type)}
                                    className="type-pill font-inter text-sm px-4 py-2 rounded-sm border transition-all duration-200"
                                    style={{
                                        borderColor: form.incidentType === type ? '#d97706' : '#e7e5e4',
                                        color: form.incidentType === type ? '#d97706' : '#78716c',
                                        background: form.incidentType === type ? '#fffbf0' : 'white',
                                        fontWeight: 300,
                                    }}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>

                        {/* Urgency */}
                        <p className="font-mono-jb text-xs text-stone-400 tracking-widest uppercase mb-3">
                            How urgent does this seem to you?
                        </p>
                        <div className="flex flex-col gap-3">
                            {URGENCY_LEVELS.map(({ value, label, description }) => (
                                <button
                                    key={value}
                                    onClick={() => update('urgency', value)}
                                    className="urgency-card text-left px-5 py-4 border rounded-sm transition-all duration-200"
                                    style={{
                                        borderColor: form.urgency === value ? '#d97706' : '#e7e5e4',
                                        background: form.urgency === value ? '#fffbf0' : 'white',
                                    }}
                                >
                                    <p className="font-inter text-sm text-stone-700" style={{ fontWeight: 500 }}>
                                        {label}
                                    </p>
                                    <p className="font-inter text-xs text-stone-400 mt-0.5" style={{ fontWeight: 300 }}>
                                        {description}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── Step 5: Identity ── */}
                {step === 4 && (
                    <div className="step-enter">
                        <h2 className="font-playfair text-stone-800 mb-2"
                            style={{ fontSize: '2rem' }}>
                            Before you go.
                        </h2>
                        <p className="font-inter text-stone-400 mb-8 text-sm" style={{ fontWeight: 300 }}>
                            Your report is complete. These are entirely optional.
                        </p>

                        {/* Anonymous checkbox */}
                        <label className="flex items-start gap-4 mb-5 cursor-pointer">
                            <div
                                onClick={() => {
                                    update('anonymous', !form.anonymous)
                                    if (!form.anonymous) {
                                        update('wantsUpdates', false)
                                        update('name', '')
                                        update('email', '')
                                    }
                                }}
                                className="mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200"
                                style={{
                                    borderColor: form.anonymous ? '#d97706' : '#d6d3d1',
                                    background: form.anonymous ? '#d97706' : 'white',
                                }}
                            >
                                {form.anonymous && (
                                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                        <path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5"
                                              strokeLinecap="round" />
                                    </svg>
                                )}
                            </div>
                            <div>
                                <p className="font-inter text-sm text-stone-700" style={{ fontWeight: 500 }}>
                                    Stay anonymous
                                </p>
                                <p className="font-inter text-xs text-stone-400 mt-0.5" style={{ fontWeight: 300 }}>
                                    No personal data will be stored with your report
                                </p>
                            </div>
                        </label>

                        {/* Name field — only if not anonymous */}
                        {!form.anonymous && (
                            <div className="ml-9 mb-5">
                                <input
                                    type="text"
                                    value={form.name}
                                    onChange={(e) => update('name', e.target.value)}
                                    placeholder="Your name (optional)"
                                    className="w-full font-inter text-stone-700 bg-white border border-stone-200 rounded-sm px-5 py-4 text-sm focus:outline-none focus:border-amber-400 transition-colors"
                                    style={{ fontWeight: 300 }}
                                />
                            </div>
                        )}

                        {/* Keep me updated checkbox — only if not anonymous */}
                        {!form.anonymous && (
                            <label className="flex items-start gap-4 mb-5 cursor-pointer">
                                <div
                                    onClick={() => update('wantsUpdates', !form.wantsUpdates)}
                                    className="mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200"
                                    style={{
                                        borderColor: form.wantsUpdates ? '#d97706' : '#d6d3d1',
                                        background: form.wantsUpdates ? '#d97706' : 'white',
                                    }}
                                >
                                    {form.wantsUpdates && (
                                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                            <path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5"
                                                  strokeLinecap="round" />
                                        </svg>
                                    )}
                                </div>
                                <div>
                                    <p className="font-inter text-sm text-stone-700" style={{ fontWeight: 500 }}>
                                        Keep me updated
                                    </p>
                                    <p className="font-inter text-xs text-stone-400 mt-0.5" style={{ fontWeight: 300 }}>
                                        We'll email you when your report is reviewed and actioned
                                    </p>
                                </div>
                            </label>
                        )}

                        {/* Email field — only if wants updates */}
                        {!form.anonymous && form.wantsUpdates && (
                            <div className="ml-9">
                                <input
                                    type="email"
                                    value={form.email}
                                    onChange={(e) => update('email', e.target.value)}
                                    placeholder="Your email address"
                                    className="w-full font-inter text-stone-700 bg-white border border-stone-200 rounded-sm px-5 py-4 text-sm focus:outline-none focus:border-amber-400 transition-colors"
                                    style={{ fontWeight: 300 }}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* ── Submit error ── */}
                {submitError && (
                    <div className="mt-6 px-4 py-3 rounded-sm border border-red-200 bg-red-50">
                        <p className="font-inter text-sm text-red-700" style={{ fontWeight: 400 }}>
                            {submitError}
                        </p>
                    </div>
                )}

                {/* ── Navigation ── */}
                <div className="flex justify-between items-center mt-10">
                    {step > 1 ? (
                        <button
                            onClick={() => setStep((s) => s - 1)}
                            className="font-mono-jb text-xs text-stone-400 hover:text-stone-600 transition-colors tracking-wider uppercase"
                        >
                            ← Back
                        </button>
                    ) : (
                        <div />
                    )}

                    {step < TOTAL_STEPS ? (
                        <button
                            onClick={() => { if (canNext()) setStep((s) => s + 1) }}
                            disabled={!canNext()}
                            className="font-inter px-8 py-3 rounded-sm text-white transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                            style={{
                                background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                                fontSize: '0.9rem',
                            }}
                        >
                            Continue →
                        </button>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={submitting}
                            className="font-inter px-8 py-3 rounded-sm text-white transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{
                                background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                                fontSize: '0.9rem',
                            }}
                        >
                            {submitting ? 'Submitting...' : 'Submit Report'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ReportIncident