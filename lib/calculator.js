function round2(value){
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateTicketPrice({basePrice,quantity,buyerType,daysBefore}){
    let factor = 1;
    const discountsApplied = [];

    if (buyerType === 'student'){
        factor *= 0.8;
        discountsApplied.push('student (-20%)');
    }else if(buyerType === 'senior'){
        factor *= 0.7;
        discountsApplied.push('senior (-30%)');
    }

    if (daysBefore >= 30){
        factor *= 0.85;
        discountsApplied.push('early_bird (-15%)');
    }

    if (quantity >= 10){
        factor *= 0.9;
        discountsApplied.push('group_10+ (-10%)');
    }

    const rawDiscountedTicket = basePrice * factor;
    const rawPricePerTicket = rawDiscountedTicket * 1.05;
    const rawSubTotal = rawDiscountedTicket * quantity;
    const rawServiceFee = rawSubTotal * 0.05;
    const rawTotal = rawSubTotal + rawServiceFee;
    const discountPercent = round2((1-factor)*100);

    let category = 'standard';
    if (discountPercent >= 30){
        category = 'super-saver';
    }else if(discountPercent > 0){
        category = 'saver';
    }

    return {
        pricePerTicket: round2(rawPricePerTicket),
        discountedTicketPrice: round2(rawDiscountedTicket),
        discountsApplied: discountsApplied,
        discountPercent,
        serviceFee: round2(rawServiceFee),
        total: round2(rawTotal),
        category,
    };
}

module.exports = { calculateTicketPrice };