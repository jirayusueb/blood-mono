import type { Html } from 'effect/ui/html'
import { AppRoute } from '@/shared/config'
import { Button } from '@/shared/ui/button'
import { ButtonLink } from '@/shared/ui/button-link'
import { isDraft, type PostFormModel } from '../model/post-form'
import { Message } from '../model/post-form-message'
import { HandFocusToSave } from './hand-focus-to-save'

export const whileWorking = ({ isBusy }: PostFormModel) => ({ disabled: isBusy, focusableWhenDisabled: true })

export const FormActions = (h: Html.H<typeof Message.Type>, model: PostFormModel) => {
  const { post, isBusy, isSettling } = model
  const isPublic = post?.status === 'published'
  const whileSettling = { disabled: isBusy || isSettling, focusableWhenDisabled: true }

  return h.div.class('flex flex-wrap gap-2').children(
    Button(h, {
      variant: post === null || isPublic ? 'default' : 'outline',
      props: { ...whileWorking(model), type: 'submit' },
    }).children(isDraft(post) ? 'Save draft' : 'Save'),
    post !== null &&
      !isPublic &&
      Button(h, { props: whileSettling, onPress: Message.ClickedPublish() })
        .key('publish')
        .onMount(HandFocusToSave())
        .children(isDraft(post) ? 'Publish' : 'Publish again'),
    isPublic &&
      Button(h, { variant: 'outline', props: whileSettling, onPress: Message.ClickedArchive() })
        .key('archive')
        .onMount(HandFocusToSave())
        .children('Archive'),
    post !== null &&
      isDraft(post) &&
      Button(h, { variant: 'ghost', props: whileWorking(model), onPress: Message.ClickedDelete() }).children('Delete'),
    ButtonLink(h, { href: AppRoute.MyPosts.href(), variant: 'ghost' }).children('Back to my posts'),
  )
}
