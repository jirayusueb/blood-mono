const long = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

export const formatDate = (time: string) => long.format(new Date(time))
