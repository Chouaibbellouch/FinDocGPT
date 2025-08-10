import fs from 'node:fs/promises'
import path from 'node:path'
import { ModelMeta } from './types'

const MODELS_DIR = path.resolve(process.cwd(), 'models')

async function ensureDir() {
  await fs.mkdir(MODELS_DIR, { recursive: true })
}

export async function getModelPaths(symbol: string) {
  await ensureDir()
  const base = path.join(MODELS_DIR, `${symbol.toUpperCase()}`)
  return {
    modelPath: `${base}.pkl.json`, // using JSON for simplicity; replace with real binary as needed
    metaPath: `${base}.meta.json`,
  }
}

export async function readMeta(symbol: string): Promise<ModelMeta | null> {
  const { metaPath } = await getModelPaths(symbol)
  try {
    const raw = await fs.readFile(metaPath, 'utf8')
    const meta = JSON.parse(raw) as ModelMeta
    const ageHours = (Date.now() - meta.trainedAt) / (1000 * 60 * 60)
    return { ...meta, modelAgeHours: ageHours }
  } catch {
    return null
  }
}

export async function writeModel(symbol: string, model: unknown, meta: Omit<ModelMeta, 'modelAgeHours'>) {
  const { modelPath, metaPath } = await getModelPaths(symbol)
  await fs.writeFile(modelPath, JSON.stringify(model), 'utf8')
  await fs.writeFile(metaPath, JSON.stringify(meta), 'utf8')
}

export async function readModel<T = unknown>(symbol: string): Promise<T | null> {
  const { modelPath } = await getModelPaths(symbol)
  try {
    const raw = await fs.readFile(modelPath, 'utf8')
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

