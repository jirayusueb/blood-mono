import { Layer, Redacted, Schema } from 'effect'
import { Command, Component, Head, Router, type View } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Auth } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { SignIn, SignUp } from '../api/start-session'
import { Message, Password } from '../model/sign-in-message'

const Navigation = Router.navigable(AppRoute)

export const SignInPage = Html.component({
  name: 'SignInPage',
  props: Schema.Struct({ isSignUp: Schema.Boolean }),
  model: Schema.Struct({
    email: Schema.String,
    name: Schema.String,
    password: Password,
    error: Schema.NullOr(Schema.String),
  }),
  message: Message,
})
  .make({
    init: () => ({ email: '', name: '', password: Redacted.make(''), error: null }),
    update: {
      ChangedEmail: ($, { value }) => $.evolve({ email: value }),
      ChangedName: ($, { value }) => $.evolve({ name: value }),
      ChangedPassword: ($, { value }) => $.evolve({ password: value }),
      SubmittedForm: ($) => {
        const { email, name, password } = $.model
        return $.evolve({ error: null }).run(
          $.props.isSignUp ? SignUp.make({ email, name, password }) : SignIn.make({ email, password }),
        )
      },
      StartedSession: ($) =>
        $.evolve({ password: Redacted.make('') }).run(
          Navigation.MyPosts.replace().pipe(Command.asNoop),
        ),
      FailedStart: ($, { reason }) => $.evolve({ error: reason }),
    },
    head: ({ props }) => [Head.title(props.isSignUp ? 'Create an account' : 'Sign in')],
    view: (h, model) => {
      const { isSignUp } = h.props
      const field = (name: string, label: string, input: View.Content<typeof Message.Type>) =>
        h.div.class('flex flex-col gap-2').children(
          Label(h).attr('for', h.id(name)).children(label),
          input,
        )
      return Card(h, { class: 'mx-auto w-full max-w-sm' }).children(
        CardHeader(h).children(
          CardTitle(h).children(h.h1(isSignUp ? 'Create an account' : 'Sign in')),
        ),
        CardContent(h).children(
          h.form.class('flex flex-col gap-4').on('submit', Message.SubmittedForm()).children(
            isSignUp &&
              field(
                'name',
                'Name',
                Input(h, {
                  props: { value: model.name },
                  onUpdate: ({ value }) => Message.ChangedName({ value }),
                }).attrs({ id: h.id('name'), autocomplete: 'name', required: '' }),
              ),
            field(
              'email',
              'Email',
              Input(h, {
                props: { value: model.email },
                onUpdate: ({ value }) => Message.ChangedEmail({ value }),
              }).attrs({ id: h.id('email'), type: 'email', autocomplete: 'email', required: '' }),
            ),
            field(
              'password',
              isSignUp ? 'Password, at least 8 characters' : 'Password',
              Input(h, {
                props: { value: Redacted.value(model.password) },
                onUpdate: ({ value }) => Message.ChangedPassword({ value: Redacted.make(value) }),
              }).attrs({
                id: h.id('password'),
                type: 'password',
                autocomplete: isSignUp ? 'new-password' : 'current-password',
                required: '',
              }),
            ),
            model.error !== null && ErrorAlert(h, model.error),
            Button(h, {
              props: { type: 'submit', disabled: h.isRunning(SignIn) || h.isRunning(SignUp) },
            }).children(isSignUp ? 'Create account' : 'Sign in'),
            h.p.class('text-muted-foreground text-sm').children(
              isSignUp ? 'Already have an account? ' : 'New here? ',
              h.a
                .class('text-foreground underline underline-offset-4')
                .attr('href', isSignUp ? AppRoute.SignIn.href() : AppRoute.SignUp.href())
                .children(isSignUp ? 'Sign in' : 'Create an account'),
            ),
          ),
        ),
      )
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(SignIn.layer, SignUp.layer).pipe(Layer.provide(Auth.layerHttp)),
    ),
  )
