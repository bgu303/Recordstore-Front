export const SEARCH_MENU_ICON = '<span class="ag-custom-menu-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M10.5 3a7.5 7.5 0 1 0 4.73 13.32l4.22 4.21 1.41-1.41-4.21-4.22A7.5 7.5 0 0 0 10.5 3zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"></path></svg></span>';

export const parseGridPageIndex = value => {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const pageIndex = Number(value);
    return Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : null;
};
