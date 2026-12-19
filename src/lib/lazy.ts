/**
 * An object that is only made when something first reads from it. The
 * Worker's bindings can't be read while a module loads, only during a request,
 * so clients built from them (the databases) are made on first use and kept.
 */
export const lazy = <T extends object>(make: () => T): T => {
	let made: T | undefined;
	const target = (): T => {
		made ??= make();
		return made;
	};
	return new Proxy({} as T, {
		get: (_, key) => {
			const real = target();
			const value: unknown = Reflect.get(real, key, real);
			// Methods keep working when they are passed around on their own.
			return typeof value === "function" ? value.bind(real) : value;
		},
		has: (_, key) => Reflect.has(target(), key),
	});
};
