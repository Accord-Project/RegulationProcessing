export function bsddLookup(regulation: string, term:string) {
	if (regulation.includes("ES")) return "http://127.0.0.1:8000/ParcelChecker";
	if (regulation.includes("UK")) return "http://127.0.0.1:8000";
}