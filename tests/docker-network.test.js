import assert from "node:assert/strict";
import test from "node:test";
import { networkConfig } from "../scripts/docker-network.mjs";

const saved = { HOMOLOG_LAN_IP: "10.0.0.5", HOMOLOG_PUBLIC_IP: "192.0.2.5" };
const home = () => ({ ethernet: [{ family: "IPv4", internal: false, address: "10.0.0.5" }] });
const away = () => ({ wifi: [{ family: "IPv4", internal: false, address: "192.168.1.6" }] });

test("modo local ignora endereços salvos mesmo com o mesmo IP em outra rede", () => {
	for (const interfaces of [home, away, () => ({})])
		assert.deepEqual(networkConfig("local", saved, interfaces), {});
});

test("LAN ignora IP público e a publicação exige escolha explícita e interface ativa", () => {
	assert.deepEqual(networkConfig("lan", saved, home), { HOMOLOG_LAN_IP: saved.HOMOLOG_LAN_IP });
	assert.deepEqual(networkConfig("public", saved, home), saved);
	assert.throws(() => networkConfig("public", saved, away), /indisponível/);
	assert.throws(() => networkConfig("lan", saved, away), /indisponível/);
	assert.throws(() => networkConfig("public", { ...saved, HOMOLOG_PUBLIC_IP: "" }, home), /PUBLIC_IP/);
});
