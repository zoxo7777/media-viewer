import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import 'pdfjs-dist/build/pdf.worker.min.mjs?url'

const ICONS = {
  video: <path d="M4 6h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm13 3 4-2v10l-4-2" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m3 17 5-5 4 4 3-3 6 6" /></>,
  pdf: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h6" /></>,
}

function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

function DropZone({ accept, onFiles, label, icon }) {
  const ref = useRef(null)
  const [over, setOver] = useState(false)
  const pick = (e) => {
    const f = e.target.files?.[0]
    if (f) onFiles(f)
    e.target.value = ''
  }
  const drop = (e) => {
    e.preventDefault()
    setOver(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFiles(f)
  }
  return (
    <div
      className={`dropzone ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      onClick={() => ref.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') ref.current?.click() }}
    >
      <input ref={ref} type="file" accept={accept} onChange={pick} hidden />
      <span className="drop-icon"><Icon name={icon} size={26} /></span>
      <strong>{label}</strong>
      <span>or drag & drop here</span>
    </div>
  )
}

function VideoPanel() {
  const [url, setUrl] = useState('')
  const [file, setFile] = useState('')
  const onFile = (f) => { setFile(URL.createObjectURL(f)); setUrl('') }
  const src = file || url

  return (
    <div className="workspace">
      <div className="workspace-head">
        <span className="w-icon"><Icon name="video" /></span>
        <div><h1>Video player</h1><p>MP4, WebM, Ogg and any format your browser can play</p></div>
      </div>
      <div className="grid-2">
        <div className="stack">
          <DropZone accept="video/*" onFiles={onFile} label="Open video file" icon="video" />
          <div className="field">
            <label htmlFor="video-url">Video URL</label>
            <input id="video-url" className="text-input" placeholder="https://example.com/video.mp4" value={url}
              onChange={(e) => { setUrl(e.target.value); setFile('') }} />
          </div>
        </div>
        <div className="stage">
          {src ? <video key={src} controls src={src} className="video" /> : <Empty icon="video" title="Nothing playing" hint="Open a file or paste a URL" />}
        </div>
      </div>
    </div>
  )
}

function ImagePanel() {
  const [images, setImages] = useState([])
  const [lightbox, setLightbox] = useState(null)
  const onFile = (f) => setImages((prev) => [URL.createObjectURL(f), ...prev].slice(0, 24))

  return (
    <div className="workspace">
      <div className="workspace-head">
        <span className="w-icon"><Icon name="image" /></span>
        <div><h1>Image viewer</h1><p>JPG, PNG, WebP, GIF, SVG and more</p></div>
      </div>
      <DropZone accept="image/*" onFiles={onFile} label="Open image file" icon="image" />
      {images.length ? (
        <div className="thumbs">
          {images.map((u, i) => (
            <button key={i} className="thumb" onClick={() => setLightbox(u)} aria-label={`Open image ${i + 1}`}>
              <img src={u} alt={`image-${i}`} loading="lazy" />
            </button>
          ))}
        </div>
      ) : <Empty icon="image" title="No images yet" hint="Open an image to start a gallery" />}
      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="presentation">
          <img src={lightbox} alt="preview" />
          <button className="close" onClick={() => setLightbox(null)} aria-label="Close preview">✕</button>
        </div>
      )}
    </div>
  )
}

function PdfPanel() {
  const [doc, setDoc] = useState(null)
  const [file, setFile] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)
  const canvasRef = useRef(null)

  const load = async (f) => {
    setFile(f.name)
    const buf = await f.arrayBuffer()
    const d = await pdfjsLib.getDocument({ data: buf }).promise
    setDoc(d)
    setPages(d.numPages)
    setPage(1)
  }

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!doc || !canvasRef.current || cancelled) return
      const p = await doc.getPage(page)
      const vp = p.getViewport({ scale: 2 })
      const canvas = canvasRef.current
      canvas.width = vp.width
      canvas.height = vp.height
      await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise
    }
    run()
    return () => { cancelled = true }
  }, [doc, page])

  return (
    <div className="workspace">
      <div className="workspace-head">
        <span className="w-icon"><Icon name="pdf" /></span>
        <div><h1>PDF viewer</h1><p>Rendered with PDF.js — all standard PDF formats</p></div>
      </div>
      <div className="pdf-top">
        <DropZone accept="application/pdf,.pdf" onFiles={load} label="Open PDF file" icon="pdf" />
        {file && <span className="filename">{file}</span>}
      </div>
      {doc ? (
        <div className="pdf-stage">
          <canvas ref={canvasRef} className="pdf-canvas" />
          <div className="pager">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">‹</button>
            <span>{page} / {pages}</span>
            <button onClick={() => setPage((p) => Math.min(pages, p + 1))} aria-label="Next page">›</button>
          </div>
        </div>
      ) : <Empty icon="pdf" title="No document open" hint="Open a PDF to read it here" />}
    </div>
  )
}

function Empty({ icon, title, hint }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={30} /></span>
      <strong>{title}</strong>
      <span>{hint}</span>
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('video')
  const tabs = [
    { id: 'video', label: 'Videos', icon: 'video' },
    { id: 'image', label: 'Images', icon: 'image' },
    { id: 'pdf', label: 'PDF', icon: 'pdf' },
  ]

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo.svg" className="logo" alt="logo" />
          <div><strong>MediaVault</strong><span>All-format viewer</span></div>
        </div>
        <nav aria-label="Viewer sections">
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'nav active' : 'nav'} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              <Icon name={t.icon} /><span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot"><span className="dot" /> Ready</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <span className="crumb">Viewer / <b>{tabs.find((t) => t.id === tab)?.label}</b></span>
          <span className="mobile-tabs">
            {tabs.map((t) => (
              <button key={t.id} className={tab === t.id ? 'chip active' : 'chip'} onClick={() => setTab(t.id)} aria-label={t.label}>
                <Icon name={t.icon} size={18} />
              </button>
            ))}
          </span>
        </header>
        <main className="content">
          {tab === 'video' && <VideoPanel />}
          {tab === 'image' && <ImagePanel />}
          {tab === 'pdf' && <PdfPanel />}
        </main>
      </div>
    </div>
  )
}
