const medium = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

export const formatDate = (time: string) => medium.format(new Date(time))
