// Device-local gazelle observations. Photos are kept outside the forecast's read path.
// Transactions keep metadata and images together, including on quota failures.
window.GazelleLog = (() => {
  'use strict'
  const name = 'beit-nattif:gazelles', format = name + ':1'
  const MB = 1024 * 1024, limit = 60 * MB
  const error = message => { throw new Error(message) }
  const check = ok => { if (!ok) error('פרטי התצפית או מבנה הגיבוי אינם תקינים.') }
  const full = 'אין מספיק מקום ביומן הצבאים. גבה את היומן ופנה מקום במכשיר או ביומן.'
  const unavailable = 'אין גישה ליומן הצבאים. בדוק שהדפדפן מאפשר אחסון באתר.'
  const integer = (n,a,b) => Number.isInteger(n) && n >= a && n <= b
  const coord = v => Number.isFinite(v) && v >= -2000 && v < 2000
  const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id)
  function visit(row) {
    check(row && typeof row === 'object')
    const {id,x,y,ax,ay,date,minutes,kind,count,duration} = row
    check(validId(id) && coord(x) && coord(y) && (ax === null && ay === null || coord(ax) && coord(ay)))
    check(typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date)
    check(integer(minutes,0,1439) && integer(duration,1,720) &&
      (kind === 'seen' ? integer(count,1,999) : ['none','sign'].includes(kind) && count === 0))
    const out = {id,x,y,ax,ay,date,minutes,kind,count,duration}
    for (const k of ['behavior','direction','herd','disturbance','weather','note']) {
      check(typeof row[k] === 'string' && row[k].length <= (k === 'note' ? 1600 : 160))
      out[k] = row[k].replace(/[\x00-\x09\x0b-\x1f\x7f\u202A-\u202E\u2066-\u2069]/g,' ').trim()
    }
    return out
  }
  function open() {
    return new Promise((resolve,reject) => {
      const req = indexedDB.open(name,1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore('visits',{keyPath:'id'})
        req.result.createObjectStore('photos')
      }
      req.onerror = req.onblocked = () => reject(new Error(unavailable))
      req.onsuccess = () => resolve(req.result)
    })
  }
  const read = req => new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  async function run(write,fn) {
    let db, tx
    try {
      db = await open()
      tx = db.transaction(['visits','photos'],write ? 'readwrite' : 'readonly')
      const done = new Promise((resolve,reject) => {
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error || new Error(unavailable))
      })
      const result = fn(tx.objectStore('visits'),tx.objectStore('photos'))
      return (await Promise.all([result,done]))[0]
    } catch(e) {
      try { tx.abort() } catch {}
      if (e?.name === 'QuotaExceededError') error(full)
      if (/^[א-ת]/.test(e?.message)) throw e
      error(unavailable)
    } finally { db?.close() }
  }
  // A canvas redraw strips EXIF metadata, including embedded GPS coordinates.
  async function thumbnail(input) {
    if (input == null) return null
    try {
      let src
      if (typeof input === 'string') {
        check(input.length < 2*MB && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(input))
        src = input
      } else {
        check(input instanceof Blob && input.size <= 20*MB && /^image\/(jpeg|png|webp|heic|heif)$/i.test(input.type))
        src = await new Promise((resolve,reject) => {
          const r = new FileReader()
          r.onload = () => resolve(r.result)
          r.onerror = reject
          r.readAsDataURL(input)
        })
      }
      const image = new Image()
      image.src = src
      await image.decode()
      const w = image.naturalWidth, h = image.naturalHeight
      check(w && h && w*h <= 52000000)
      const scale = Math.min(1,1024/Math.max(w,h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1,Math.round(w*scale))
      canvas.height = Math.max(1,Math.round(h*scale))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(image,0,0,canvas.width,canvas.height)
      const jpeg = canvas.toDataURL('image/jpeg',0.78)
      canvas.width = canvas.height = 0
      check(jpeg.startsWith('data:image/jpeg;base64,/9j/') && jpeg.length < 2*MB)
      return jpeg
    } catch { error('התמונה לא נקלטה. נסה תמונת JPEG עד 20 מ״ב.') }
  }
  // Reserve space for a restorable JSON export, including photos and UTF-8 text.
  const bytes = row => new Blob([JSON.stringify(row)]).size + 32 + row.photoSize
  const strip = ({photoSize,...row}) => row
  async function merge(rows,edit) {
    return run(true,async (v,p) => {
      const old = await read(v.getAll())
      const sizes = new Map(old.map(row => [row.id,row]))
      let size = old.reduce((sum,row) => sum+bytes(row),1024), added = 0
      const writes = []
      for (const {row,photo} of rows) {
        const prev = sizes.get(row.id)
        if (prev && !edit) continue
        const stored = {...row,photoSize:photo?.length ?? prev?.photoSize ?? 0}
        size += bytes(stored) - (prev ? bytes(prev) : 0)
        if (!prev) added++
        writes.push({stored,photo})
      }
      if (size > limit || old.length+added > 5000) error(full)
      for (const {stored,photo} of writes) {
        v.put(stored)
        if (photo) p.put(photo,stored.id)
      }
      return added
    })
  }
  return Object.freeze({
    async list() {
      const rows = await run(false,v => read(v.getAll()))
      return rows.map(strip).sort((a,b) => b.date.localeCompare(a.date) || b.minutes-a.minutes)
    },
    async photo(id) {
      check(validId(id))
      return (await run(false,(v,p) => read(p.get(id)))) ?? null
    },
    async save(input,file=null) {
      const row = visit({...input,id:input?.id || 'g'+Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(2)).join('-')})
      await merge([{row,photo:await thumbnail(file)}],true)
      return row
    },
    async remove(id) {
      check(validId(id))
      await run(true,(v,p) => { v.delete(id); p.delete(id) })
    },
    async backup() {
      const [rows,keys,images] = await run(false,(v,p) =>
        Promise.all([read(v.getAll()),read(p.getAllKeys()),read(p.getAll())]))
      const photos = new Map(keys.map((k,i) => [k,images[i]]))
      const visits = rows.map(r => ({...strip(r),photo:photos.get(r.id) ?? null}))
      return new Blob([JSON.stringify({format,visits})],{type:'application/json'})
    },
    async restore(file) {
      check(file instanceof Blob && file.size <= limit)
      let data
      try { data = JSON.parse(await file.text()) } catch { error('לא ניתן לקרוא את קובץ הגיבוי.') }
      check(data?.format === format && Array.isArray(data.visits) && data.visits.length <= 5000)
      const seen = new Set(), rows = []
      for (const entry of data.visits) {
        const row = visit(entry)
        check(!seen.has(row.id))
        seen.add(row.id)
        rows.push({row,photo:await thumbnail(entry.photo)})
      }
      return merge(rows,false)
    }
  })
})()
