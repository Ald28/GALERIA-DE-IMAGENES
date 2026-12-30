import { v2 as cloud } from 'cloudinary'
import { env } from './env.js'

cloud.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true
})

export interface Asset { public_id: string, secure_url: string }
export interface Storage {
  upload(data: Buffer): Promise<Asset>
  destroy(id: string): Promise<void>
  url(id: string, width: number): string
}

export const storage: Storage = {
  upload: buffer => new Promise((resolve, reject) => {
    cloud.uploader.upload_stream({ folder: 'galeria' }, (error, result) => {
      if (error || !result) return reject(error)
      resolve(result)
    }).end(buffer)
  }),
  destroy: async id => {
    const { result } = await cloud.uploader.destroy(id, { invalidate: true })
    if (!['ok', 'not found'].includes(result)) throw new Error('Cloudinary')
  },
  url: (id, width) => cloud.url(id, {
    width, crop: 'limit', quality: 'auto', fetch_format: 'auto', secure: true
  })
}
