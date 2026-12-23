/** The mark of The Rising: a gold peak over a red one. */
export function rising() {
	const svgNS = "http://www.w3.org/2000/svg";

	const svg = document.createElementNS(svgNS, "svg");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("aria-hidden", "true");

	const head = document.createElementNS(svgNS, "circle");
	head.setAttribute("cx", "8");
	head.setAttribute("cy", "2.6");
	head.setAttribute("r", "1.6");
	head.setAttribute("fill", "#d6a94f");
	svg.appendChild(head);

	for (const [d, color] of [
		["M2 12 8 6l6 6", "#d6a94f"],
		["M4.5 14.5 8 11l3.5 3.5", "#b3241a"],
	]) {
		const path = document.createElementNS(svgNS, "path");
		path.setAttribute("d", d);
		path.setAttribute("fill", "none");
		path.setAttribute("stroke", color);
		path.setAttribute("stroke-width", "2");
		path.setAttribute("stroke-linecap", "round");
		path.setAttribute("stroke-linejoin", "round");
		svg.appendChild(path);
	}

	return svg;
}
