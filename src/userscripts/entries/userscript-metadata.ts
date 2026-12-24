export interface UserscriptMetadata {
	name: string;
	description: string;
	version: string;
	matches: string[];
	runAt: "document-start" | "document-body" | "document-end" | "document-idle";
	connect?: string[];
	/** For a script that isn't part of TornTools' own set: its full name, author and where to get help and updates. */
	standalone?: { name: string; namespace: string; author: string; icon: string; supportURL: string; downloadURL: string };
}
