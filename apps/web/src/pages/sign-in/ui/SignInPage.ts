import { Layer, Redacted, Schema } from 'effect'
import { Command, Component, Head, Router, UiSchema, type View } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Auth } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { Icon, type IconData } from '@/shared/lib/icon'
import { LockIcon } from '@/shared/lib/icons'
import { EyeIcon, EyeOffIcon, MailIcon } from '@/shared/lib/lucide-icons'
import { Button } from '@/shared/ui/button'
import { BringIntoView } from '@/shared/ui/bring-into-view'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { SignIn } from '../api/sign-in'
import { Message, Password } from '../model/sign-in-message'

const Navigation = Router.navigable(AppRoute)

const SignInPageEvents = UiSchema.TaggedEnum({ SignedIn: {} })

export const SignInPage = Html.component({
  name: 'SignInPage',
  model: Schema.Struct({
    email: Schema.String,
    password: Password,
    showsPassword: Schema.Boolean,
    error: Schema.NullOr(Schema.String),
  }),
  message: Message,
  events: SignInPageEvents,
})
  .make({
    init: () => ({ email: '', password: Redacted.make(''), showsPassword: false, error: null }),
    update: {
      ChangedEmail: ($, { value }) => $.evolve({ email: value }),
      ChangedPassword: ($, { value }) => $.evolve({ password: value }),
      ToggledPassword: ($) => $.evolve({ showsPassword: !$.model.showsPassword }),
      // Hidden again on the way out: browsers offer to save a password only from a password field.
      SubmittedForm: ($) => {
        const { email, password } = $.model
        return $.evolve({ showsPassword: false, error: null }).run(SignIn.make({ email, password }))
      },
      SignedIn: ($) =>
        $.evolve({ password: Redacted.make('') })
          .emit(SignInPageEvents.SignedIn())
          .run(Navigation.MyPosts.replace().pipe(Command.asNoop)),
      FailedSignIn: ($, { reason }) => $.evolve({ error: reason }),
    },
    head: () => [Head.title('Sign in')],
    view: (h, model) => {
      const submitting = h.isRunning(SignIn)
      const field = (
        name: string,
        label: string,
        icon: IconData,
        control: View.Content<typeof Message.Type>,
        action?: View.Content<typeof Message.Type>,
      ) =>
        h.div
          .key(name)
          .class('flex flex-col gap-2')
          .children(
            Label(h).attr('for', h.id(name)).children(label),
            h.div.class('field-with-icon').children(Icon(h, icon), control, action),
          )

      return h.section.class('mx-auto flex w-full max-w-sm flex-col gap-8 sm:pt-6').children(
        h.div
          .class('flex flex-col gap-2')
          .children(
            h.h1.class('text-title').children('Sign in'),
            h.p.class('text-muted-foreground').children('Pick up your drafts where you left them.'),
          ),
        h.form
          .class('flex flex-col gap-5')
          .on('submit', Message.SubmittedForm())
          .children(
            field(
              'email',
              'Email',
              MailIcon,
              Input(h, {
                props: { value: model.email },
                onUpdate: ({ value }) => Message.ChangedEmail({ value }),
              }).attrs({
                id: h.id('email'),
                type: 'email',
                autocomplete: 'email',
                placeholder: 'you@example.com',
                required: '',
              }),
            ),
            field(
              'password',
              'Password',
              LockIcon,
              Input(h, {
                props: { value: Redacted.value(model.password) },
                onUpdate: ({ value }) => Message.ChangedPassword({ value: Redacted.make(value) }),
              }).attrs({
                id: h.id('password'),
                type: model.showsPassword ? 'text' : 'password',
                autocomplete: 'current-password',
                placeholder: 'Your password',
                autocapitalize: 'off',
                spellcheck: 'false',
                required: '',
              }),
              h.button
                .class('field-action text-muted-foreground hover:text-link cursor-pointer')
                .attrs({
                  type: 'button',
                  'aria-label': model.showsPassword ? 'Hide password' : 'Show password',
                  'aria-controls': h.id('password'),
                })
                .on('click', Message.ToggledPassword())
                .children(Icon(h, model.showsPassword ? EyeOffIcon : EyeIcon)),
            ),
            Button(h, { props: { type: 'submit', disabled: submitting, focusableWhenDisabled: true } }).children(
              submitting ? 'Signing in…' : 'Sign in',
            ),
            model.error !== null && h.div.key('error').onMount(BringIntoView()).children(ErrorAlert(h, model.error)),
          ),
      )
    },
  })
  .pipe(Component.provide(SignIn.layer.pipe(Layer.provide(Auth.layerHttp))))
