import { NextRequest, NextResponse } from 'next/server'
import { DocsRequestSchema, PortalDocType } from '@baikaltrain/agent-api'
import { getBookingDocs } from '@/lib/baikaltrain'
import { handleRouteError, requireAuth } from '@/lib/route-utils'

const DOC_SLUG: Record<PortalDocType, string> = {
  [PortalDocType.Tickets]: 'tickets',
  [PortalDocType.Confirmation]: 'confirmation',
  [PortalDocType.Invoice]: 'invoice',
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ bookId: string }> },
) {
  const auth = await requireAuth()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const { bookId } = await context.params
    const body = await req.json()
    const parsed = DocsRequestSchema.parse(body)
    const result = await getBookingDocs(bookId, parsed)

    const shouldDownload = req.nextUrl.searchParams.get('download') === 'true'
    if (!shouldDownload) {
      return NextResponse.json({
        docs: result.docs,
        docsZip: result.docsZip,
      })
    }

    const safeBookId = bookId.replace(/[^A-Za-z0-9_-]/g, '')

    // If multiple docs requested with getDocs: true and docsZip is returned, stream ZIP
    if (result.docsZip && result.docs.length > 1) {
      const zipBuffer = Buffer.from(result.docsZip, 'base64')
      return new NextResponse(zipBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${safeBookId}-documents.zip"`,
          'Content-Length': String(zipBuffer.length),
        },
      })
    }

    const firstDoc = result.docs[0]
    if (!firstDoc) {
      return NextResponse.json(
        { error: { code: 'no_document', message: 'Документ не возвращён сервером' } },
        { status: 404 },
      )
    }

    const pdfBuffer = Buffer.from(firstDoc.docBase64, 'base64')
    const slug = DOC_SLUG[firstDoc.typeDocs] || 'document'
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeBookId}-${slug}.pdf"`,
        'Content-Length': String(pdfBuffer.length),
      },
    })
  } catch (err) {
    return handleRouteError(err)
  }
}
