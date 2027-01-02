import { badge } from "./art.js";

const get = (id) => document.getElementById(id);
const panel = (button, focus) => ({ button, focus });
const build = (id, title, text, task) => ({
	id,
	title,
	text,
	task,
	building: id,
	art: ["colony", id],
	...panel("open-build", `[data-tool="${id}"]`),
});
const people = panel("open-creatures", "#creatures");
const research = panel("open-research", "#projects");
const tasks = panel("open-missions", "#goals");
const combat = panel("open-expedition", "#wild-setup");
const eggs = panel("open-eggs", "#egg-slots");

// IDs permanecem estáveis quando a ordem das aulas muda.
export const chapters = [
	[
		"Primeiros passos",
		[
			{
				id: "welcome",
				title: "Bem-vindo ao Minimun!",
				art: ["creatures", "Musguito"],
				text: "Você cuida de uma colônia de insetos. Comece com uma coleta, construa uma casa e receba sua primeira recompensa. Depois, escolha o próximo assunto no índice.",
				task: "Use a bússola no alto à esquerda para voltar aqui.",
				hint: "Os atalhos abrem o jogo real. Você decide quando gastar materiais. Os exercícios de perguntas são gratuitos.",
			},
			{
				id: "map",
				title: "Conheça seu terreno",
				art: ["colony", "madeira"],
				focus: ".toolbar.camera",
				text: "A barra superior mostra seu estoque e o limite de cada recurso. Árvores fornecem madeira, rochas dão pedra, flores dão pólen e a água vem das fontes e margens de lagos. A mina fornece cristais.",
				task: "Aproxime o mapa com + e use Ajustar para voltar.",
				hint: "Toque numa criatura para selecioná-la. Arraste-a para a grama ou para um ponto de coleta compatível.",
			},
			{
				id: "workers",
				title: "Faça sua primeira coleta",
				art: ["creatures", "Lumifox"],
				...people,
				focus: "#task",
				text: "Seus primeiros trabalhadores já buscam madeira e pedra. Em Suas criaturas, escolha um deles e mude a tarefa para Água. Ele vai à fonte ou ao lago e volta com a carga. Sem espaço ou sem caminho, o trabalho pode parar.",
				task: "Atribua água a um trabalhador.",
				check: (p) =>
					p.creatures.some(
						(c) => c.role === "trabalhador" && c.task === "agua",
					),
				hint: "Use o seletor de tarefa abaixo da lista. Ao voltar ao jogo, a produção automática recupera até 10 minutos de trabalho.",
			},
			{
				id: "roles",
				title: "Cada espécie tem uma profissão",
				art: ["creatures", "Bronzim"],
				...people,
				text: "Trabalhadores coletam e podem transportar. Carregadores levam o estoque dos depósitos ao Centro. Reprodutores geram ovos. Guerreiros participam da exploração livre. A espécie define a profissão ao nascer.",
				task: "Qual criatura pode partir para a exploração livre?",
				quiz: [
					"Um carregador",
					"Um guerreiro",
					1,
					"Só os guerreiros podem integrar essa equipe.",
				],
			},
			{
				id: "affinity",
				title: "Encontre a tarefa ideal",
				art: ["icons", "cristal"],
				...people,
				text: "Passe o cursor ou toque no ícone de afinidade ao lado da criatura. Compare carga, velocidade, energia, vida, ataque e defesa. O nível e os atributos individuais também influenciam o desempenho.",
				task: "Procure um recurso que combine com um trabalhador.",
				hint: "As minas compartilham uma reserva. A extração leva vários ciclos e a reserva se recupera aos poucos.",
			},
			build(
				"casa",
				"Casa",
				"Aumenta o limite de população. Criaturas, ovos e gerações em andamento usam vagas. A casa fica disponível ao terminar a construção.",
				"Escolha Casa e toque na grama livre. Deixe caminho para as entregas.",
			),
			{
				id: "first-goal",
				title: "Receba o XP da casa",
				art: ["icons", "xp"],
				...tasks,
				text: "Ao cumprir um objetivo, abra Progresso da colônia e toque em Receber. Construir a casa e o laboratório e resgatar as duas recompensas são os primeiros passos para melhorar o Centro.",
				task: "Resgate a missão de construir uma casa.",
				check: (p) =>
					p.progression.objectives.some((g) => g.id === "shelter" && g.claimed),
				hint: "Se preferir, use a aba Metas iniciais para ver o que falta.",
			},
		],
	],
	[
		"Desenvolva a colônia",
		[
			build(
				"deposito",
				"Depósito",
				"Aumenta a capacidade de cada recurso e encurta a viagem de coleta. Materiais deixados nele só ficam disponíveis para gastar após a entrega no Centro.",
				"Posicione um depósito perto da coleta. Verifique o estoque tocando na estrutura.",
			),
			{
				id: "transport",
				title: "Leve os materiais ao Centro",
				art: ["creatures", "Cargol"],
				...people,
				text: "Um carregador faz o transporte automaticamente. Você também pode selecionar um trabalhador e escolher Transportar ao centro. Confira os estoques locais se o total da barra superior não aumentar.",
				task: "Como usar a madeira que está no depósito?",
				quiz: [
					"Transportar ao Centro",
					"Construir outra casa",
					0,
					"O transporte transforma o estoque local em recursos disponíveis.",
				],
			},
			build(
				"cabana",
				"Cabana",
				"Uma criatura por vez pode descansar aqui para recuperar energia mais rápido. Ela também pode descansar fora da cabana. Energia e vida em batalha são atributos diferentes.",
				"Arraste uma criatura com energia baixa até uma cabana desocupada.",
			),
			build(
				"laboratorio",
				"Laboratório",
				"Permite pesquisar tecnologias, evoluir criaturas e fazer fusões. Abra a estrutura para ver as opções. O nível do laboratório e o do Centro liberam melhorias.",
				"Construa o laboratório e resgate o objetivo correspondente.",
			),
			{
				id: "centro",
				title: "Centro da Colônia",
				art: ["colony", "centro"],
				...panel("level", "#colony-upgrade"),
				text: "O Centro recebe entregas e determina limites e níveis de construção. A evolução exige XP e materiais. O preço considera todos os depósitos permitidos no nível atual. Confira o custo e o tempo antes de confirmar.",
				task: "Compare seu estoque com os requisitos do próximo nível.",
				hint: "Se o custo superar a capacidade, construa ou melhore depósitos.",
			},
			{
				id: "improve",
				title: "Organize e expanda o mapa",
				art: ["colony", "torre"],
				...panel("open-build", "#expansion"),
				text: "Toque em uma estrutura para consultar informações, mover, melhorar ou remover quando permitido. Melhorias levam tempo. No fim do menu Construir você pode ampliar as bordas com cristais e selos.",
				task: "Procure o tamanho e o custo da próxima expansão.",
				hint: "A expansão é permanente. Para cancelar uma construção antes de posicionar, use Selecionar ou Esc.",
			},
			{
				id: "science",
				title: "Logística e Engenharia",
				art: ["colony", "laboratorio"],
				...research,
				text: "Logística aumenta a carga das viagens e libera a evolução de criaturas. Engenharia aumenta a capacidade por nível dos depósitos. Cada pesquisa exige materiais e níveis mínimos.",
				task: "Confira o requisito de Logística.",
				focus: '[data-row="logistics"]',
				check: (p) => p.progress.research.includes("logistics"),
			},
			{
				id: "evolve",
				title: "Evolua uma criatura",
				art: ["icons", "energia"],
				...research,
				text: "Selecione a criatura no mapa antes de abrir Pesquisa e evolução. Consulte o custo do próximo nível. Você também pode abrir a lista de evolução pelo laboratório. Aguarde o fim da geração para evoluir um reprodutor ocupado.",
				task: "Evoluir permite trocar a profissão?",
				quiz: [
					"Sim",
					"Não",
					1,
					"A espécie mantém sua profissão. Evoluir melhora o desempenho da criatura.",
				],
			},
		],
	],
	[
		"Ovos e genética",
		[
			build(
				"ninho",
				"Ninho",
				"Escolha duas criaturas diferentes, incluindo pelo menos um reprodutor. Antes de confirmar, veja custo, tempo e chances. A raridade dos pais influencia a duração. Os reprodutores ficam ocupados até o ovo ficar pronto.",
				"Cada ninho gera um ovo por vez. Melhore o ninho para reduzir o tempo ou construa outro para usar outro reprodutor.",
			),
			{
				id: "genes",
				title: "Herança e mutações",
				art: ["eggs", "Épica"],
				...panel("open-bestiary", "#bestiary-dialog"),
				text: "O ovo já recebe uma raridade na geração. Os pais influenciam as chances e podem transmitir características e afinidades. Uma mutação pode introduzir variações. Compare os pares no ninho antes de escolher.",
				task: "Abra o Bestiário para acompanhar as espécies descobertas.",
				hint: "A raridade do ovo é conhecida antes de você descobrir qual criatura vai nascer.",
			},
			{
				id: "eggs",
				title: "Ovos guardados",
				art: ["eggs", "Rara"],
				...eggs,
				text: "Abra o inventário para consultar raridade e situação dos ovos. Um ovo guardado espera sua decisão. Você pode anunciá-lo ou escolher uma incubadora. Excluir um ovo é permanente e não devolve materiais.",
				task: "O ovo começa a chocar assim que fica pronto?",
				quiz: [
					"Não, eu inicio a incubação",
					"Sim, automaticamente",
					0,
					"O ovo permanece guardado até você iniciar a incubação.",
				],
			},
			build(
				"incubadora",
				"Incubadora",
				"Toque numa incubadora livre e selecione um ovo guardado. Retire o anúncio antes, se necessário. Depois de iniciada a incubação, o ovo fica indisponível para venda e nasce ao fim do prazo.",
				"Confira a duração antes de iniciar. Ovos mais raros levam mais tempo para chocar.",
			),
			{
				id: "fusion",
				title: "Fusão é permanente",
				art: ["creatures", "Violeta"],
				...panel("open-fusion", ".pair-fields"),
				text: "A fusão exige um laboratório e consome duas criaturas para formar uma nova. Confira as chances, os materiais e as espécies que podem desaparecer da colônia. Espere a entrega das cargas antes de confirmar.",
				task: "Onde os pais permanecem na colônia?",
				quiz: [
					"Na fusão",
					"Na reprodução pelo ninho",
					1,
					"A fusão consome as duas criaturas. O ninho mantém os pais.",
				],
			},
		],
	],
	[
		"Missões e economia",
		[
			{
				id: "refine",
				title: "Refino e feira",
				art: ["icons", "cristal"],
				...research,
				focus: '[data-row="refine"]',
				text: "Em Pesquisa e evolução, use pedra, água e pólen para refinar cristais. O refino eficiente aumenta a produção a partir do Centro N3. A feira oferece uma troca diária por cristal e XP.",
				task: "Compare o custo do refino com seu estoque.",
			},
			{
				id: "missions",
				title: "Missões diárias e semanais",
				art: ["icons", "selos"],
				...tasks,
				text: "O refino avança a missão diária. Para a semanal, vença encontros diferentes em Exploração e defesa nos dias exigidos. Repetir a mesma vitória no dia não aumenta a contagem. Resgate os prêmios no painel.",
				task: "Confira as duas contagens independentes.",
			},
			{
				id: "market",
				title: "Mercado de ovos",
				art: ["eggs", "Lendária"],
				...panel("open-market", "#seals"),
				text: "Reserve uma vaga e use selos para comprar ovos de jogadores. Para vender, escolha um ovo guardado, o preço e a duração. A taxa indicada só é descontada na venda. O comprador vê o valor cheio. Cancelar ou deixar o anúncio vencer libera o ovo sem custo.",
				task: "O que pode ser anunciado?",
				quiz: [
					"Ovo guardado",
					"Guerreiro adulto",
					0,
					"Apenas ovos disponíveis, antes da incubação. Consulte seus anúncios e o histórico no mercado.",
				],
			},
			{
				id: "fish",
				title: "Coleção de peixinhos",
				art: ["icons", "agua"],
				...panel("open-fish", "#fish-grid"),
				text: "Cada carga de água pode trazer um peixe, inclusive no progresso offline. Lago e fonte têm espécies exclusivas. A coleção mostra silhuetas, habitat, quantidade e primeira captura. Repetidos não ocupam o depósito.",
				task: "Confira quantas espécies você encontrou.",
				hint: "Escolha uma margem de lago ou uma fonte para variar as descobertas.",
			},
		],
	],
	[
		"Defesa e aventura",
		[
			build(
				"torre",
				"Torre",
				"Libera a defesa contra o enxame invasor. A torre de maior nível aumenta a proteção da equipe nessa batalha. Toque na torre para preparar a defesa.",
				"Compare o nível da sua torre com a proteção exibida no encontro.",
			),
			{
				id: "battle",
				title: "Encontros e defesa",
				art: ["creatures", "Zafiro"],
				...combat,
				focus: "#squad",
				text: "Escolha até três criaturas. A primeira da lista recebe os ataques. Compare a vida, a defesa e os golpes com o inimigo. Vença encontros para obter tesouros, liberar os próximos e ganhar os prêmios da primeira vitória.",
				task: "Monte uma equipe e confira os encontros antes de lutar.",
				hint: "O relatório da última batalha ajuda a decidir quem colocar na frente.",
			},
			build(
				"posto",
				"Posto de Exploração",
				"Libera a exploração livre com um a três guerreiros. As melhorias ampliam a mochila e a visão, depois liberam poção e mais eventos. O nível do Centro influencia a dificuldade e os prêmios.",
				"Construa o posto e abra Exploração e defesa para conferir as saídas disponíveis.",
			),
			{
				id: "wild",
				title: "Explore sem seguir etapas",
				art: ["field", "Guardião"],
				...combat,
				text: "Toque no chão para andar e no inimigo para definir o alvo. Selecione um guerreiro ou o grupo. Arraste a câmera, ajuste o zoom e use o minimapa. A névoa esconde caminhos, eventos e armadilhas. O aviso de perigo indica uma armadilha próxima.",
				task: "Confira a equipe disponível antes de partir.",
				hint: "Escolha entre defensivo, agressivo, cauteloso e manual. Ative habilidades e poções no momento certo.",
			},
			{
				id: "camp",
				title: "Volte com os prêmios",
				art: ["field", "bau"],
				...combat,
				text: "Aproxime-se do baú e abra-o. Se for um mímico, vença a luta. Continue explorando ou volte ao acampamento com os sobreviventes e escolha Guardar e sair. Fechar a janela mantém a expedição ativa.",
				task: "Como garantir todos os achados?",
				quiz: [
					"Voltar e guardar",
					"Abandonar pelo menu",
					0,
					"Abandonar salva metade dos materiais. A derrota salva um quarto. Em ambos os casos você perde os ovos e selos da mochila. Recolha excedentes pelo painel.",
				],
			},
		],
	],
	[
		"Comunidade e conta",
		[
			{
				id: "chat",
				title: "Chat e segurança",
				art: ["creatures", "Aquafin"],
				focus: "#chat-room",
				text: "O chat geral é público. Use o controle de opacidade e o botão de minimizar. No menu de uma mensagem, você pode bloquear um jogador ou denunciar abuso. Evite compartilhar senha, e-mail ou outros dados pessoais.",
				task: "Localize o menu de uma mensagem sem enviar nada.",
			},
			{
				id: "friends",
				title: "Amizades e visitas",
				art: ["creatures", "Folina"],
				...panel("open-friends", "#friends"),
				text: "Abra o menu de uma mensagem para enviar amizade. Veja os pedidos e aceite ou recuse. Você decide quais amigos podem ver sua colônia, inclusive offline. Revogue o acesso quando quiser.",
				task: "Confira pedidos, bloqueios e permissões de visita.",
			},
			{
				id: "ranking",
				title: "Ranking de colônias",
				art: ["icons", "trofeu"],
				...panel("open-ranking", "#ranking-status"),
				text: "O troféu mostra as 20 primeiras colônias, por nível e depois por XP. Use Atualizar ranking para buscar a lista mais recente.",
				task: "Encontre a classificação no painel.",
			},
			{
				id: "sound",
				title: "Som e música",
				art: ["creatures", "Brotim"],
				focus: "#sound-panel",
				text: "No alto à direita, abra o alto-falante para ajustar a música e os efeitos separadamente. Você pode silenciar a música e manter os efeitos.",
				task: "Abra os controles e escolha o volume que preferir.",
			},
			{
				id: "account",
				title: "Proteja sua conta",
				art: ["icons", "trofeu"],
				...panel("mail-settings", "#mail-form"),
				text: "Na homologação, use apenas endereços .test e contas de teste. A caixa local é compartilhada. Em E-mail, confirme a senha e valide o endereço pelo link recebido. Depois, use Esqueci minha senha na entrada. Em computador compartilhado, use Sair ao terminar.",
				task: "O tutorial pode ser revisto pela bússola.",
				hint: "Use Metas iniciais para continuar desenvolvendo a colônia no seu ritmo.",
			},
		],
	],
];
export const lessons = chapters.flatMap(([chapter, pages]) =>
	pages.map((page) => ({ ...page, chapter })),
);

export function lessonStatus(page, p, price) {
	if (page.building) {
		const q = p.buildingQuotas[page.building];
		const cost = p.costs[page.building];
		const missing = Object.fromEntries(
			Object.entries(cost)
				.filter(([k, v]) => p.resources[k] < v)
				.map(([k, v]) => [k, v - p.resources[k]]),
		);
		return [
			q.count ? "✓ Construído" : "Custo",
			`${q.count}/${q.limit}`,
			price(cost),
			q.count < q.limit && Object.keys(missing).length
				? `Falta reunir ${price(missing)}`
				: "",
		]
			.filter(Boolean)
			.join(" · ");
	}
	if (page.check?.(p)) return "✓ Você já realizou esta atividade.";
	const { daily, weekly, refining } = p.progression;
	switch (page.id) {
		case "centro":
			return `Nível ${p.level} · ${p.xp}/${p.progression.requiredXp} XP. ${page.hint}`;
		case "missions":
			return `Hoje, ${daily.refined}/${daily.crystals} cristais para ganhar ${daily.seals} selo. Na semana, vença ${weekly.encounters} encontros distintos por dia em ${weekly.days} dias para receber ${weekly.seals} selos. Você completou ${weekly.daysDone} dia(s).`;
		case "refine":
			return `${price(refining.cost)} → ${refining.amount} cristal(is) por refino.`;
		case "wild":
			return `${p.adventure.remaining} saída(s) hoje. ${page.hint}`;
		case "affinity":
			return `Afinidade de coleta · +${p.genetics.affinityBonusPercent}%. ${page.hint}`;
		default:
			return page.hint ?? "";
	}
}

export function colonyTutorial(send, price, inspectBuilding) {
	const guide = get("guide"),
		index = get("tour-index"),
		tour = get("tour"),
		compass = get("open-guide");
	const ribbon = document.createElement("button");
	ribbon.type = "button";
	ribbon.className = "tour-ribbon";
	let player,
		position = 0,
		highlight,
		practice,
		review = false;
	const current = () => lessons[position];
	const key = () => `minimun.tour.${player.id}`;
	function remember(page) {
		try {
			localStorage.setItem(
				key(),
				JSON.stringify({ page, base: player.tutorial?.page }),
			);
		} catch {
			/* O servidor recebe a posição ao pausar. */
		}
	}
	for (const [chapter, pages] of chapters) {
		const group = document.createElement("optgroup");
		group.label = chapter;
		for (const page of pages) group.append(new Option(page.title, page.id));
		index.append(group);
	}
	const meter = get("tour-progress");
	meter.max = lessons.length;
	function tab(goals) {
		tour.hidden = goals;
		get("guide-goals").hidden = !goals;
		get("tour-tab").setAttribute("aria-pressed", !goals);
		get("goals-tab").setAttribute("aria-pressed", goals);
	}
	function clearPractice() {
		highlight?.classList.remove("tour-highlight");
		highlight = null;
		practice = null;
		ribbon.remove();
	}
	function available(page) {
		const el = page.button
			? get(page.button)
			: page.focus
				? document.querySelector(page.focus)
				: null;
		return el && !el.hidden && !el.disabled;
	}
	function refresh() {
		const page = current();
		if (!tour.hidden && guide.open) {
			const status = get("tour-state");
			const unavailable = (page.button || page.focus) && !available(page);
			const text = unavailable
				? "Esta opção não está disponível nesta sessão. Alguns painéis exigem uma conta conectada."
				: lessonStatus(page, player, price);
			if (status.textContent !== text) status.textContent = text;
			status.hidden = !text;
			get("tour-show").hidden = !available(page);
			if (!get("tour-icon").querySelector(".sprite")) {
				const icon = badge(...page.art, 64);
				if (icon) get("tour-icon").replaceChildren(icon);
			}
		}
		if (practice) {
			const done =
				page.check?.(player) ||
				(page.building &&
					player.buildingQuotas[page.building].count > practice.count);
			practice.done = !!done;
			const text = done
				? "✓ Atividade realizada · Próxima lição →"
				: `↩ Tutorial · ${page.quiz || !practice.dialog ? page.title : page.task}`;
			if (ribbon.textContent !== text) ribbon.textContent = text;
		}
	}
	function render() {
		const page = current();
		index.value = page.id;
		meter.value = position + 1;
		get("tour-chapter").textContent =
			`${page.chapter} · ${position + 1}/${lessons.length}`;
		get("tour-title").textContent = page.title;
		get("tour-text").textContent = page.text;
		get("tour-task").textContent = page.task;
		get("tour-icon").replaceChildren(badge(...page.art, 64) ?? "✦");
		const choices = get("tour-choices"),
			answer = get("tour-answer");
		answer.hidden = true;
		choices.replaceChildren();
		if (page.quiz)
			for (const [i, label] of page.quiz.slice(0, 2).entries()) {
				const button = document.createElement("button");
				button.textContent = label;
				button.onclick = () => {
					const correct = i === page.quiz[2];
					answer.hidden = false;
					answer.textContent =
						(correct ? "Isso mesmo! " : "Tente de novo. ") + page.quiz[3];
					for (const b of choices.children) b.removeAttribute("data-correct");
					button.dataset.correct = correct;
				};
				choices.append(button);
			}
		get("tour-back").disabled = position === 0;
		get("tour-next").textContent =
			position === lessons.length - 1
				? "Concluir"
				: position === 0
					? "Começar"
					: "Próximo";
		get("tour-pause").textContent = review ? "Fechar" : "Continuar depois";
		get("tour-show").textContent = page.building
			? player.buildings.some((b) => b.type === page.building)
				? "Ver na minha colônia"
				: "Ver em Construir"
			: "Mostrar no jogo";
		refresh();
		guide.scrollTop = 0;
	}
	function open() {
		if (!player) return;
		clearPractice();
		tab(false);
		if (!guide.open) guide.showModal();
		render();
		index.focus({ preventScroll: true });
	}
	function go(n) {
		position = n;
		render();
		remember(current().id);
	}
	function save(finished) {
		if (!player) return;
		finished = finished || review;
		const page = finished ? lessons[0].id : current().id;
		remember(page);
		if (
			player.tutorial?.page !== page ||
			player.tutorial?.finished !== finished
		)
			send({ type: "tutorial", page, finished });
	}
	function close(finished) {
		save(finished);
		guide.close();
		if (finished) {
			position = 0;
			review = true;
		}
		compass.focus({ preventScroll: true });
	}
	compass.onclick = open;
	get("goals-tab").onclick = () => tab(true);
	get("tour-tab").onclick = () => {
		tab(false);
		render();
	};
	get("tour-pause").onclick = () => close(false);
	get("tour-next").onclick = () =>
		position === lessons.length - 1 ? close(true) : go(position + 1);
	get("tour-back").onclick = () => go(position - 1);
	index.onchange = () => go(index.selectedIndex);
	guide.addEventListener("cancel", () => save(false));
	guide.querySelector("form").onsubmit = () => save(false);
	function onMap() {
		if (!practice) return;
		document.querySelector(".map-stage").append(ribbon);
		practice.dialog = null;
		refresh();
	}
	ribbon.onclick = () => {
		const dialog = practice?.dialog;
		const advance = practice?.done && position < lessons.length - 1;
		clearPractice();
		dialog?.close();
		if (document.querySelector('[data-tool].active:not([data-tool="select"])'))
			document.querySelector('[data-tool="select"]').click();
		open();
		if (advance) go(position + 1);
	};
	get("tour-show").onclick = () => {
		const page = current();
		if (!available(page)) return;
		guide.close();
		practice = {
			count: page.building ? player.buildingQuotas[page.building].count : 0,
		};
		const existing =
			page.building && player.buildings.find((b) => b.type === page.building);
		if (existing) inspectBuilding(existing);
		else if (page.button) get(page.button).click();
		highlight = document.querySelector(
			existing ? "#building-info" : page.focus,
		);
		if (highlight?.tagName === "DETAILS") highlight.open = true;
		highlight?.classList.add("tour-highlight");
		const dialog =
			highlight?.closest("dialog[open]") ??
			document.querySelector("dialog[open]");
		if (dialog) {
			practice.dialog = dialog;
			dialog.prepend(ribbon);
			const session = practice;
			dialog.addEventListener(
				"close",
				() => {
					if (practice === session && !dialog.open) onMap();
				},
				{ once: true },
			);
			highlight?.scrollIntoView({ block: "nearest" });
		} else onMap();
		refresh();
	};
	function reset() {
		player = null;
		clearPractice();
		guide.close();
		review = false;
	}
	function update(p) {
		if (!p.progression) return;
		const first = player?.id !== p.id;
		player = p;
		if (first) {
			clearPractice();
			review = !!p.tutorial?.finished;
			let id = p.tutorial?.page;
			try {
				const draft = JSON.parse(localStorage.getItem(key()) ?? "null");
				if (!review && draft && draft.base === id) id = draft.page;
			} catch {
				/* Usa o progresso do servidor. */
			}
			position = Math.max(
				0,
				lessons.findIndex((l) => l.id === id),
			);
			if (
				p.tutorial?.page === "" &&
				!review &&
				!document.querySelector("dialog[open]")
			)
				open();
		}
		refresh();
	}
	return { update, reset };
}
