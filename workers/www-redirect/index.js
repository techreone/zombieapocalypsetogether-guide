export default {
  async fetch(request) {
    const url = new URL(request.url)
    url.hostname = 'zombieapocalypsetogether-guide.wiki'
    return Response.redirect(url.toString(), 301)
  },
}
