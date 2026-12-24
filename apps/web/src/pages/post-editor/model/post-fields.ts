import { Schema } from 'effect'
import type { OwnPost, PostDraft } from '@/shared/api'

export const FieldName = Schema.Literals(['title', 'slug', 'content', 'tags'])
export type FieldName = typeof FieldName.Type

type Fields = { readonly [K in FieldName]: string }

export const fieldsOf = (post: OwnPost | null): Fields => ({
  title: post?.title ?? '',
  slug: post?.slug ?? '',
  content: post?.content ?? '',
  tags: post?.tags.join(', ') ?? '',
})

export const draftOf = ({ title, slug, content, tags }: Fields): PostDraft => ({
  title,
  slug,
  content,
  tags: tags
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== ''),
})
