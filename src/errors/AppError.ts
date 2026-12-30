export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: string[]
  ) {
    super(message)
    this.name = 'AppError'
  }
}
