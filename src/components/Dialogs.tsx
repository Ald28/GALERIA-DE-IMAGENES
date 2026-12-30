import * as Dialog from '@radix-ui/react-dialog'
import * as Alert from '@radix-ui/react-alert-dialog'
import { X, ChevronLeft, ChevronRight, Upload, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, images, uploadBody, type Photo } from '../services/api'
import { toast } from 'sonner'

type Close = { close: () => void }
export function Viewer({
  photos,
  start,
  close,
}: { photos: Photo[]; start: number } & Close) {
  const [index, move] = useState(start)
  const photo = photos[index]
  function step(n: number) {
    move((i) => (i + n + photos.length) % photos.length)
  }
  if (!photo) return null
  return (
    <Dialog.Root open onOpenChange={close}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay dark" />
        <Dialog.Content
          className="viewer"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') step(1)
            if (e.key === 'ArrowLeft') step(-1)
          }}
        >
          <Dialog.Close aria-label="Cerrar" className="round close">
            <X />
          </Dialog.Close>
          <img src={photo.ampliada} alt={photo.titulo} />
          <div className="caption">
            <Dialog.Title>{photo.titulo}</Dialog.Title>
            <Dialog.Description>{photo.descripcion}</Dialog.Description>
          </div>
          {photos.length > 1 && (
            <>
              <button
                aria-label="Anterior"
                className="round prev"
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Siguiente"
                className="round next"
                onClick={() => step(1)}
              >
                <ChevronRight />
              </button>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type FormProps = Close & { saved: () => void; photo?: Photo }
function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const src = URL.createObjectURL(file)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  return url ? <img src={url} alt={file.name} /> : null
}
export function Editor({ close, photo, saved }: FormProps) {
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  function select(next: File[]) {
    setError('')
    if (
      next.length > 5 ||
      next.some(
        (f) =>
          f.size > 10 * 1024 ** 2 ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(f.type),
      )
    ) {
      setError('Elige hasta 5 fotos JPEG, PNG o WebP de hasta 10 MiB cada una.')
      return
    }
    setFiles(next)
    setVersion((v) => v + 1)
  }
  return (
    <Dialog.Root
      open
      onOpenChange={() => {
        if (!busy) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="panel modal">
          <Dialog.Close disabled={busy} aria-label="Cerrar" className="close">
            <X />
          </Dialog.Close>
          <Dialog.Title>{photo ? 'Editar foto' : 'Subir fotos'}</Dialog.Title>
          <Dialog.Description className="muted">
            {photo
              ? 'Actualiza la información y la visibilidad.'
              : 'Hasta 5 archivos JPEG, PNG o WebP de 10 MiB y 25 MP cada uno.'}
          </Dialog.Description>
          <form
            className="stack mt-5"
            onSubmit={async (e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const meta = Array.from(
                { length: photo ? 1 : files.length },
                (_, i) => ({
                  titulo: String(data.get('title' + i)).trim(),
                  descripcion: String(data.get('desc' + i)).trim(),
                  visible: data.has('visible' + i),
                }),
              )
              if (meta.some((item) => !item.titulo)) {
                setError('Cada foto necesita un título.')
                return
              }
              setBusy(true)
              setError('')
              try {
                if (photo) await api(images + '/' + photo.id, 'PATCH', meta[0])
                else
                  await api(
                    images + (files.length > 1 ? '/lote' : ''),
                    'POST',
                    uploadBody(files, meta),
                  )
                toast.success(
                  photo
                    ? 'Foto actualizada'
                    : files.length === 1
                      ? 'Foto subida'
                      : 'Fotos subidas',
                )
                saved()
                close()
              } catch (err) {
                setError((err as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            {!photo && (
              <label
                className="drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (!busy) select(Array.from(e.dataTransfer.files))
                }}
              >
                <Upload />
                {files.length
                  ? 'Cambiar selección'
                  : 'Seleccionar o arrastrar fotos'}
                <input
                  type="file"
                  className="sr-only"
                  multiple
                  disabled={busy}
                  accept="image/jpeg,image/webp,image/png"
                  onChange={(e) => {
                    select(Array.from(e.target.files || []))
                    e.target.value = ''
                  }}
                />
              </label>
            )}
            {(photo ? [undefined] : files).map((file, i) => (
              <fieldset
                disabled={busy}
                key={version + '-' + i}
                className="editrow"
              >
                {file ? (
                  <Preview file={file} />
                ) : (
                  <img src={photo?.miniatura} alt="" />
                )}
                <div className="min-w-0 grid gap-3">
                  <label>
                    Título
                    <input
                      required
                      name={'title' + i}
                      maxLength={150}
                      defaultValue={
                        photo?.titulo ??
                        file?.name.replace(/\.[^.]+$/, '').slice(0, 150)
                      }
                    />
                  </label>
                  <label>
                    Descripción
                    <textarea
                      name={'desc' + i}
                      maxLength={2000}
                      rows={2}
                      defaultValue={photo?.descripcion}
                    />
                  </label>
                  <label className="flex gap-2 items-center">
                    <input
                      type="checkbox"
                      name={'visible' + i}
                      defaultChecked={photo?.visible}
                    />
                    Publicar en la galería
                  </label>
                </div>
              </fieldset>
            ))}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="flex gap-2 justify-end">
              <Dialog.Close
                disabled={busy}
                type="button"
                className="btn outlineBtn"
              >
                Cancelar
              </Dialog.Close>
              <button
                className="btn primary"
                disabled={busy || (!photo && !files.length)}
              >
                {busy
                  ? 'Guardando…'
                  : photo
                    ? 'Guardar cambios'
                    : 'Subir fotos'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Confirm({ photo, close, saved }: FormProps & { photo: Photo }) {
  const [busy, setBusy] = useState(false)
  return (
    <Alert.Root
      open
      onOpenChange={() => {
        if (!busy) close()
      }}
    >
      <Alert.Portal>
        <Alert.Overlay className="overlay" />
        <Alert.Content className="panel modal small stack">
          <Alert.Title>¿Eliminar esta foto?</Alert.Title>
          <Alert.Description>
            «{photo.titulo}» se eliminará de la galería y de Cloudinary. Esta
            acción es permanente.
          </Alert.Description>
          <div className="flex gap-2 justify-end">
            <Alert.Cancel className="btn outlineBtn" disabled={busy}>
              Cancelar
            </Alert.Cancel>
            <button
              className="btn danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await api(images + '/' + photo.id, 'DELETE')
                  toast.success('Foto eliminada')
                } catch (e) {
                  toast.error((e as Error).message)
                } finally {
                  saved()
                  close()
                }
              }}
            >
              <Trash2 size={16} />
              {busy ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  )
}
