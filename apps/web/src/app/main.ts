import './styles/global.css'
import { Effect, Layer } from 'effect'
import { FetchHttpClient } from 'effect/http'
import { Router } from 'effect/ui'
import { BrowserHost, BrowserRouter } from 'effect/ui/html'
import { AppRoute } from '@/shared/config'
import { App } from './App'
import { playClicks } from './click-sound'

const Main = BrowserHost.mount(App, Router.props(AppRoute), document.getElementById('app')!).pipe(
  Layer.provide([BrowserRouter.layer({ routes: AppRoute }), FetchHttpClient.layer]),
)

Layer.launch(Main).pipe(Effect.runFork)

playClicks()
