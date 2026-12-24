import { Effect } from 'effect'
import { HttpClient, HttpClientRequest } from 'effect/http'

export const apiClient = Effect.map(HttpClient.HttpClient, (client) =>
  client.pipe(
    HttpClient.mapRequestInput(HttpClientRequest.prependUrl('/api/v1')),
    HttpClient.filterStatusOk,
  ),
)
