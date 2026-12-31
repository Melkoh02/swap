import type { FormatId } from './formats'

/** The choices that go with a format. Each engine reads the ones it knows. */
export type Settings = {
  /** Pictures, 10 to 100. */
  quality: number
  /** Longest side of a picture in pixels, or 0 to keep it. */
  side: number
  /** The most bytes a picture may have, or 0 for any number. */
  most: number
  /** Put all pictures in one PDF when they are downloaded. */
  join: boolean
  /** Leave out where and when a photo was taken, and with what. */
  strip: boolean
  /** Shorter side of a video in pixels, or 0 to keep it. */
  lines: number
  videoQuality: 'same' | 'high' | 'medium' | 'low'
  gifWidth: number
  gifRate: number
  /** What to make of PDFs: one of them all, or one of each page. */
  pages: 'join' | 'split'
  /** Pages of a PDF, in dots an inch. */
  dpi: number
  /** Kilobits a second. */
  bitrate: number
}

export const LOCKED_DOCUMENT = 'This document is locked with a password. Save a copy without one first.'

/** An archive turned into this is a list of what is in it. */
export const TABLE = 'csv' satisfies FormatId

export type Job = {
  file: File
  from: FormatId
  to: FormatId
  settings: Settings
  /** Only this many pages. */
  limit?: number
}
export type Result = {
  files: File[]
  /** Something the person should know about what came out. */
  note?: string
}

export type Reply =
  | { type: 'step'; text: string }
  | { type: 'progress'; value: number }
  | { type: 'done'; result: Result }
  | { type: 'failed'; message: string }

/** Tells the page how far a conversion is. */
export type Tell = (reply: Extract<Reply, { type: 'step' | 'progress' }>) => void

/** A failure we can explain. Its message is shown as it is. */
export class Problem extends Error {}
