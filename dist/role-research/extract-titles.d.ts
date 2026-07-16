/**
 * Extract distinct job titles from combined search result snippets for a single query.
 * Returns [] if client missing or call fails.
 */
export declare function extractJobTitlesFromSearchResults(productContext: string, searchResultsText: string): Promise<string[]>;
