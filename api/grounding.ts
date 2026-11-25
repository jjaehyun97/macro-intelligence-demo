import { createHash, timingSafeEqual } from 'node:crypto'

export interface VercelRequest {
  method?: string
  headers?: Record<string, string | string[] | undefined>
  body?: unknown
}

export interface VercelResponse {
  status: (code: number) => VercelResponse
  json: (data: unknown) => void
}

interface GroundingRequestBody {
  query?: string
  mode?: 'fast' | 'deep'
  maxOutputTokens?: number
}

const MAX_QUERY_LENGTH = 500

function getHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined
  const val = headers[name] ?? headers[name.toLowerCase()]
  return Array.isArray(val) ? val[0] : val
}

/**
 * 상수 시간(Constant-Time) 시크릿 검증 (Fail-Closed: 시크릿 미설정 시 503 차단)
 */
function verifyBridgeSecret(req: VercelRequest, res: VercelResponse): boolean {
  const expected = process.env.INTERNAL_GROUNDING_SECRET?.trim()
  if (!expected) {
    res.status(503).json({ error: 'INTERNAL_GROUNDING_SECRET is not configured on server.' })
    return false
  }

  const provided = getHeader(req.headers, 'x-grounding-secret')?.trim() || ''
  const expectedHash = createHash('sha256').update(expected).digest()
  const providedHash = createHash('sha256').update(provided).digest()

  if (!timingSafeEqual(expectedHash, providedHash)) {
    res.status(401).json({ error: 'Unauthorized grounding bridge request.' })
    return false
  }
  return true
}

/**
 * 국외(global) 엔드포인트 전송 전 한국형 개인식별정보(PII) 2차 마스킹 방어선
 */
function maskKoreanPii(text: string): string {
  return text
    .replace(/\b\d{6}-[1-4]\d{6}\b/g, '[MASKED_RRN]')
    .replace(/\b\d{3}-\d{2}-\d{5}\b/g, '[MASKED_BIZ_NO]')
    .replace(/\b01[016789]-?\d{3,4}-?\d{4}\b/g, '[MASKED_PHONE]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[MASKED_EMAIL]')
}

/**
 * Vercel OIDC JWT -> GCP Workload Identity Pool(vercel-pool) -> 단기 GCP Access Token 교환
 */
async function exchangeGcpToken(req: VercelRequest): Promise<string> {
  if (process.env.GCP_ACCESS_TOKEN?.trim()) {
    return process.env.GCP_ACCESS_TOKEN.trim()
  }

  const oidcToken = (
    getHeader(req.headers, 'x-vercel-oidc-token') ||
    process.env.VERCEL_OIDC_TOKEN ||
    ''
  ).trim()

  if (!oidcToken) {
    throw new Error('Missing x-vercel-oidc-token header.')
  }

  const projectNumber = (process.env.GCP_PROJECT_NUMBER || '662608992756').trim()
  const poolId = (process.env.GCP_WIF_POOL || 'vercel-pool').trim()
  const providerId = (process.env.GCP_WIF_PROVIDER || 'vercel-provider').trim()
  const serviceAccount = (
    process.env.GCP_SERVICE_ACCOUNT ||
    'vertex-ai-client@my-project-crypto-496705.iam.gserviceaccount.com'
  ).trim()

  const audience = `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${poolId}/providers/${providerId}`

  const stsRes = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audience,
      grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
      subjectToken: oidcToken,
    }),
  })

  if (!stsRes.ok) {
    const errText = await stsRes.text()
    throw new Error(`GCP STS exchange failed (${stsRes.status}): ${errText}`)
  }

  const stsData = (await stsRes.json()) as { access_token?: string }
  if (!stsData.access_token) {
    throw new Error('GCP STS response did not contain access_token.')
  }

  const iamRes = await fetch(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(serviceAccount)}:generateAccessToken`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stsData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        scope: ['https://www.googleapis.com/auth/cloud-platform'],
      }),
    },
  )

  if (!iamRes.ok) {
    const errText = await iamRes.text()
    throw new Error(`GCP serviceAccount token generation failed (${iamRes.status}): ${errText}`)
  }

  const iamData = (await iamRes.json()) as { accessToken?: string }
  if (!iamData.accessToken) {
    throw new Error('GCP IAM Credentials response did not contain accessToken.')
  }

  return iamData.accessToken
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }

  if (!verifyBridgeSecret(req, res)) {
    return
  }

  let parsedBody: GroundingRequestBody | null = null
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as GroundingRequestBody
    } catch {
      res.status(400).json({ error: 'Invalid JSON request body.' })
      return
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as GroundingRequestBody
  }

  const rawQuery = parsedBody?.query?.trim() || ''
  if (!rawQuery) {
    res.status(400).json({ error: 'Field "query" is required and must be non-empty.' })
    return
  }
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    res.status(400).json({ error: `Field "query" exceeds ${MAX_QUERY_LENGTH} characters.` })
    return
  }

  const mode = parsedBody?.mode === 'deep' ? 'deep' : 'fast'
  const maxOutputTokens = Math.min(Math.max(parsedBody?.maxOutputTokens ?? (mode === 'fast' ? 512 : 1024), 128), 2048)
  const sanitizedQuery = maskKoreanPii(rawQuery)

  const startedAt = Date.now()
  try {
    const accessToken = await exchangeGcpToken(req)
    const project = (process.env.GCP_PROJECT_ID || 'my-project-crypto-496705').trim()
    const location = (process.env.GCP_LOCATION || 'global').trim()
    const model = (process.env.GCP_GROUNDING_MODEL || 'gemini-3-flash-preview').trim()

    const baseHost =
      location === 'global'
        ? 'https://aiplatform.googleapis.com'
        : `https://${location}-aiplatform.googleapis.com`

    const url = `${baseHost}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`

    // 초저지연 핵심: 기본 fast 모드에서 thinkingLevel="MINIMAL" + 단일 검색 유도 지시문으로 지연 시간을 ~3.5초로 단축
    const thinkingLevel = mode === 'fast' ? 'MINIMAL' : 'LOW'
    const systemInstruction = {
      parts: [
        {
          text: '당신은 거시경제 사실 확인 리서처입니다. 검색은 꼭 필요한 핵심 쿼리 1회로 간결하게 수행하고, 출처가 확인된 최신 사실과 날짜만 요약하세요. 추측이나 투자 권유는 금지합니다.',
        },
      ],
    }

    const vertexRes = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction,
        contents: [{ role: 'user', parts: [{ text: sanitizedQuery }] }],
        tools: [{ googleSearch: {} }],
        generationConfig: {
          thinkingConfig: { thinkingLevel },
          maxOutputTokens,
          temperature: 0.1,
        },
      }),
    })

    const data = (await vertexRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> }
        groundingMetadata?: {
          webSearchQueries?: string[]
          groundingChunks?: Array<{ web?: { uri?: string; title?: string; domain?: string } }>
          searchEntryPoint?: { renderedContent?: string }
        }
      }>
      usageMetadata?: Record<string, unknown>
      error?: { message?: string }
    }

    if (!vertexRes.ok) {
      res.status(502).json({
        error: data.error?.message || `Vertex AI call failed (${vertexRes.status}).`,
      })
      return
    }

    const cand = data.candidates?.[0]
    const text = cand?.content?.parts?.map((p) => p.text ?? '').join('').trim() || ''
    const gm = cand?.groundingMetadata ?? {}
    const groundingChunks = (gm.groundingChunks ?? [])
      .map((c) => c.web)
      .filter((w): w is { uri?: string; title?: string; domain?: string } => Boolean(w))

    res.status(200).json({
      text,
      mode,
      model,
      thinkingLevel,
      latencyMs: Date.now() - startedAt,
      webSearchQueries: gm.webSearchQueries ?? [],
      groundingChunks,
      searchEntryPointHtml: gm.searchEntryPoint?.renderedContent ?? null,
      usageMetadata: data.usageMetadata ?? null,
      sourceTier: 'auxiliary_web_grounding',
      officialStatsOverrideAllowed: false,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown grounding bridge error'
    res.status(500).json({ error: message, latencyMs: Date.now() - startedAt })
  }
}
