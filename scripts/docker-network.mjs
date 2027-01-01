import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";

export function networkConfig(mode, config, interfaces = networkInterfaces) {
	if (mode === "local") return {};
	if (mode !== "lan" && mode !== "public") throw Error("Modo de rede inválido.");
	const ip = config.HOMOLOG_LAN_IP;
	const active = Object.values(interfaces()).flat().some(
		(nic) => nic && !nic.internal && nic.family === "IPv4" && nic.address === ip,
	);
	if (!active || !isIPv4(ip) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))
		throw Error("HOMOLOG_LAN_IP indisponível. Use npm run homolog:docker para acesso local.");
	if (mode === "lan") return { HOMOLOG_LAN_IP: ip };
	const external = config.HOMOLOG_PUBLIC_IP;
	if (!isIPv4(external) || /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(external))
		throw Error("Confira HOMOLOG_PUBLIC_IP no arquivo de homologação.");
	return { HOMOLOG_LAN_IP: ip, HOMOLOG_PUBLIC_IP: external };
}
