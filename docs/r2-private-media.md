# Private R2 course media

Recorded course videos and course materials use a **private** Cloudflare R2
bucket. Browsers receive only five-minute presigned PUT URLs for an authorised
admin upload and five-minute presigned GET URLs after the API has checked an
active learner enrollment. The bucket must not have public access enabled.

## Required server environment

Set `R2_ENABLED=true`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_ENDPOINT` only on the API
server. The access key must be scoped to this bucket and limited to
`GetObject`, `PutObject`, `HeadObject`, and `DeleteObject`. Never configure
these variables in Vite or expose them to browser code.

## Bucket CORS

Configure CORS at the R2 bucket for the exact deployed frontend origin(s), not
`*`. Allow `PUT` for the direct upload flow and the minimum request headers
used by the presigned request (`Content-Type`). Allow `GET` only if the signed
download/playback response is fetched directly by the browser. Do not make the
bucket public to solve CORS failures.

## Deployment verification

Before production release, test a real admin upload, a learner with an active
enrollment, a learner without enrollment, an expired signed URL, and deletion.
Confirm no object URL is publicly reachable without a valid signed request.
