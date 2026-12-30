import { useEffect, useState } from 'react'
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Images,
  Upload,
  Maximize2,
  Trash2,
  GripVertical,
  Eye,
  EyeOff,
  Pencil,
  X,
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { toast } from 'sonner'
import { api, images, positions, type Photo, type Page } from '../services/api'
import { Confirm, Editor, Viewer } from '../components/Dialogs'

type Actions = {
  open: () => void
  edit: () => void
  remove: () => void
  toggle: () => void
}
function Card({
  p,
  admin,
  busy,
  actions,
}: {
  p: Photo
  admin: boolean
  busy: boolean
  actions: Actions
}) {
  const [failed, setFailed] = useState(false)
  const drag = useSortable({
    id: p.id,
    disabled: !admin || busy || p.eliminando,
  })
  return (
    <article
      ref={drag.setNodeRef}
      className={'card ' + (drag.isDragging ? 'dragging' : '')}
      style={{
        transform: CSS.Transform.toString(drag.transform),
        transition: drag.transition,
      }}
    >
      <button
        className="thumb"
        onClick={actions.open}
        aria-label={'Ampliar ' + p.titulo}
      >
        {failed ? (
          <ImageOff />
        ) : (
          <img
            loading="lazy"
            src={p.miniatura}
            alt={p.titulo}
            onError={() => setFailed(true)}
          />
        )}
        <span className="zoom">
          <Maximize2 size={18} />
        </span>
      </button>
      <div className="details">
        <h3>{p.titulo}</h3>
        {p.descripcion && <p>{p.descripcion}</p>}
        {admin && (
          <div className="actions">
            <span className={p.visible ? 'live' : ''}>
              {p.eliminando
                ? 'Por eliminar'
                : p.visible
                  ? 'Publicada'
                  : 'Oculta'}
            </span>
            {!p.eliminando && (
              <>
                <button
                  className="touch-none cursor-grab"
                  {...drag.attributes}
                  {...drag.listeners}
                  aria-label={'Mover ' + p.titulo}
                  title="Arrastrar para ordenar"
                >
                  <GripVertical />
                </button>
                <button disabled={busy} onClick={actions.edit} title="Editar">
                  <Pencil />
                </button>
                <button
                  disabled={busy}
                  onClick={actions.toggle}
                  title={p.visible ? 'Ocultar' : 'Publicar'}
                >
                  {p.visible ? <EyeOff /> : <Eye />}
                </button>
              </>
            )}
            <button
              disabled={busy}
              onClick={actions.remove}
              title={p.eliminando ? 'Reintentar eliminación' : 'Eliminar'}
            >
              <Trash2 />
            </button>
          </div>
        )}
      </div>
    </article>
  )
}

export function Gallery({ admin }: { admin: boolean }) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [page, setPage] = useState<Page>()
  const [num, setNum] = useState(1)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filters, showFilters] = useState(false)
  const [dates, setDates] = useState({ desde: '', hasta: '' })
  const [status, setStatus] = useState('todas')
  const [list, setList] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [modal, setModal] = useState<{
    type: 'add' | 'edit' | 'delete' | 'view'
    index: number
  }>()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
  function refresh() {
    setReload((r) => r + 1)
  }
  function reset() {
    setDates({ desde: '', hasta: '' })
    setSearch('')
    setQuery('')
    setStatus('todas')
    setNum(1)
  }
  const filtered = !!(
    search ||
    dates.desde ||
    dates.hasta ||
    status !== 'todas'
  )
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(search.trim())
      setNum(1)
    }, 320)
    return () => clearTimeout(id)
  }, [search])
  useEffect(() => {
    const c = new AbortController()
    const params = new URLSearchParams({ pagina: String(num), limite: '24' })
    if (query) params.set('buscar', query)
    if (admin) params.set('estado', status)
    if (dates.desde) params.set('desde', dates.desde)
    if (dates.hasta) params.set('hasta', dates.hasta)
    setLoading(true)
    setError('')
    api<Photo[]>(
      (admin ? images : '/imagenes') + '?' + params,
      'GET',
      undefined,
      c.signal,
    )
      .then(({ data, paginacion }) => {
        if (c.signal.aborted) return
        if (num > 1 && num > paginacion.totalPaginas) {
          setNum(Math.max(1, paginacion.totalPaginas))
          return
        }
        setPhotos(data)
        setPage(paginacion)
      })
      .catch((err) => {
        if (!c.signal.aborted) setError(err.message)
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false)
      })
    return () => c.abort()
  }, [num, query, status, dates, admin, reload])

  async function change(url: string, body: unknown, message: string) {
    setBusy(true)
    try {
      await api(images + url, 'PATCH', body)
      toast.success(message)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      refresh()
      setBusy(false)
    }
  }
  const searchBox = (
    <div className="search">
      <Search size={20} />
      <input
        aria-label="Buscar fotos"
        type="search"
        placeholder="Buscar fotografías…"
        maxLength={150}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
    </div>
  )
  const dialog = { close: () => setModal(undefined), saved: refresh }
  const current = modal && photos[modal.index]
  return (
    <main>
      {!admin && (
        <section className="hero">
          <h1>Galería fotográfica</h1>
          {searchBox}
        </section>
      )}
      <section className="wrap collection" aria-label="Fotografías">
        {admin && (
          <div className="adminHead flex flex-wrap items-center justify-between gap-4">
            <h1>Administrar fotos</h1>
            <button
              className="btn primary"
              onClick={() => setModal({ type: 'add', index: -1 })}
            >
              <Upload size={18} />
              Subir fotos
            </button>
          </div>
        )}
        <div className="toolbar">
          {admin ? (
            searchBox
          ) : (
            <h2>
              {query ? 'Resultados' : 'Colección'}
              <span>{page?.total ?? '…'}</span>
            </h2>
          )}
          <div className="tools">
            {admin && (
              <select
                value={status}
                aria-label="Estado"
                onChange={(e) => {
                  setStatus(e.target.value)
                  setNum(1)
                }}
              >
                <option value="todas">Todas</option>
                <option value="publicadas">Publicadas</option>
                <option value="ocultas">Ocultas</option>
                <option value="eliminando">Por eliminar</option>
              </select>
            )}
            <button
              className={
                'btn outlineBtn ' +
                (filters || dates.desde || dates.hasta ? 'active' : '')
              }
              aria-expanded={filters}
              onClick={() => showFilters(!filters)}
            >
              <SlidersHorizontal size={16} />
              Filtros
            </button>
            <div className="switch">
              <button
                aria-label="Cuadrícula"
                aria-pressed={!list}
                onClick={() => setList(false)}
              >
                <LayoutGrid />
              </button>
              <button
                aria-label="Lista"
                aria-pressed={list}
                onClick={() => setList(true)}
              >
                <List />
              </button>
            </div>
          </div>
        </div>
        {filters && (
          <div className="filters">
            {(['desde', 'hasta'] as const).map((field) => (
              <label key={field}>
                {field === 'desde' ? 'Desde' : 'Hasta'}
                <input
                  type="date"
                  value={dates[field]}
                  max={field === 'desde' ? dates.hasta : undefined}
                  min={field === 'hasta' ? dates.desde : undefined}
                  onChange={(e) => {
                    setDates({ ...dates, [field]: e.target.value })
                    setNum(1)
                  }}
                />
              </label>
            ))}
            <button className="btn" onClick={reset}>
              <X size={16} />
              Limpiar
            </button>
          </div>
        )}
        {dates.desde && dates.hasta && dates.desde > dates.hasta ? (
          <p className="error">
            La fecha inicial debe ser anterior o igual a la final.
          </p>
        ) : error ? (
          <div className="empty" role="alert">
            {error}
            <button className="btn outlineBtn" onClick={refresh}>
              Reintentar
            </button>
          </div>
        ) : loading ? (
          <p className="empty" role="status">
            Cargando fotos…
          </p>
        ) : !photos.length ? (
          <div className="empty">
            <Images size={38} />
            {filtered
              ? 'No hay coincidencias.'
              : admin
                ? 'Sube tu primera foto.'
                : 'Aún no hay fotos publicadas.'}
            {filtered && (
              <button className="btn outlineBtn" onClick={reset}>
                Ver todas
              </button>
            )}
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!admin || busy || !over || active.id === over.id) return
              const selected = photos.filter((p) => !p.eliminando)
              const from = selected.findIndex((p) => p.id === active.id),
                to = selected.findIndex((p) => p.id === over.id)
              if (from >= 0 && to >= 0)
                change(
                  '/orden',
                  { imagenes: positions(selected, from, to) },
                  'Orden guardado',
                )
            }}
          >
            <SortableContext items={photos} disabled={!admin}>
              <div className={list ? 'rows' : 'mosaic'}>
                {photos.map((p, i) => (
                  <Card
                    key={p.id}
                    p={p}
                    admin={admin}
                    busy={busy}
                    actions={{
                      open: () => setModal({ type: 'view', index: i }),
                      edit: () => setModal({ type: 'edit', index: i }),
                      remove: () => setModal({ type: 'delete', index: i }),
                      toggle: () =>
                        change(
                          '/' + p.id,
                          { visible: !p.visible },
                          p.visible ? 'Foto oculta' : 'Foto publicada',
                        ),
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
        {page && page.totalPaginas > 1 && !error && (
          <div className="pagination">
            <button
              disabled={loading || num === 1}
              aria-label="Página anterior"
              onClick={() => setNum(num - 1)}
            >
              <ChevronLeft />
            </button>
            {num} de {page.totalPaginas}
            <button
              disabled={loading || num === page.totalPaginas}
              aria-label="Página siguiente"
              onClick={() => setNum(num + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
      {modal?.type === 'view' && (
        <Viewer photos={photos} start={modal.index} close={dialog.close} />
      )}
      {admin && (modal?.type === 'add' || modal?.type === 'edit') && (
        <Editor {...dialog} photo={current} />
      )}
      {admin && modal?.type === 'delete' && current && (
        <Confirm {...dialog} photo={current} />
      )}
    </main>
  )
}
