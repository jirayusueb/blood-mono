import { Schema } from 'effect'
import type { OwnPost, PostDraft } from '@/shared/api'

export const FieldName = Schema.Literals(['title', 'slug', 'content', 'tags'])
export type FieldName = typeof FieldName.Type

export const Fields = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  content: Schema.String,
  tags: Schema.String,
})
export type Fields = typeof Fields.Type

export const isUnsaved = (typed: Fields, saved: Fields) =>
  FieldName.literals.some((name) => typed[name] !== saved[name])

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
