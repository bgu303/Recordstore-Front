import { BASE_URL } from './Apiconstants';

const generateGuestToken = () => (
    `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
);

const getOrCreateGuestToken = () => {
    let guestToken = localStorage.getItem('guestToken');
    if (!guestToken) {
        const match = document.cookie.match(/(?:^|;\s*)guestToken=([^;]+)/);
        guestToken = match ? match[1] : null;
    }
    if (!guestToken) {
        guestToken = generateGuestToken();
    }
    localStorage.setItem('guestToken', guestToken);
    document.cookie = `guestToken=${guestToken}; path=/; max-age=${60 * 60 * 24 * 365}`;
    return guestToken;
};

export const addRecordToShoppingCart = async (record, showShoppingcart, successMessage) => {
    try {
        const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
        const requestBody = isLoggedIn
            ? { userId: localStorage.getItem('loggedInUserId'), recordId: record.id }
            : { guestToken: getOrCreateGuestToken(), recordId: record.id };
        const response = await fetch(`${BASE_URL}/shoppingcart/addtocart`, {
            method: 'POST',
            headers: { 'Content-type': 'application/json' },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            alert(response.status === 501
                ? 'Levy on jo sinun tai toisen käyttäjän ostoskorissa'
                : 'Jokin meni vikaan lisätessä koriin');
            return false;
        }

        showShoppingcart();
        alert(successMessage);
        return true;
    } catch (error) {
        console.error('Failed to add record to shopping cart:', error);
        alert('Jokin meni vikaan lisätessä koriin');
        return false;
    }
};
