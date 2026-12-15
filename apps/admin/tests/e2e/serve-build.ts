// Serves the built admin for e2e the way servers/app/nginx/default.conf does in production
const root = '.output/public';
const apiUrl = Bun.env.API_URL!;
const proxiedPaths = ['/auth', '/graphql', '/upload-image', '/audit-log'];

Bun.serve({
	hostname: 'localhost',
	port: Number(Bun.env.PORT),
	async fetch(request) {
		const { pathname, search } = new URL(request.url);

		if (
			proxiedPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
		) {
			const response = await fetch(`${apiUrl}${pathname}${search}`, {
				method: request.method,
				headers: request.headers,
				body: request.body,
				redirect: 'manual',
			});
			// fetch already decoded the body
			const headers = new Headers(response.headers);
			headers.delete('content-encoding');
			headers.delete('content-length');
			return new Response(response.body, { status: response.status, headers });
		}

		if (!pathname.startsWith('/admin')) {
			return new Response('Not found', { status: 404 });
		}

		// Left encoded so %2F can't climb out of root
		const path = pathname.slice('/admin'.length);
		const file = Bun.file(`${root}${path}`);

		if (!path.endsWith('/') && (await file.exists())) return new Response(file);
		if (path.startsWith('/_nuxt/'))
			return new Response('Not found', { status: 404 });

		return new Response(Bun.file(`${root}/index.html`), {
			headers: { 'content-type': 'text/html' },
		});
	},
});
