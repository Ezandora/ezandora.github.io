function urlsAreEquivalent(a, b)
{
    //very approximate:
    return a.href === b.href;
}

async function ContentLoad()
{
    let header_container = document.getElementById("header");
    
    if (!header_container) return;

    
    let target_url = new URL("/header.json", window.location);
    let response = await fetch(target_url, { priority: "high" });
    let header_json = await response.json();
    

    header_container.classList.add("sticky_header");    
    
    let first = true;
    for (let [name, data] of Object.entries(header_json))
    {
        let url = new URL(data["url"], window.location);
        
        let is_clickable = !urlsAreEquivalent(url, new URL(window.location));
        let element_type = "a";
        if (!is_clickable)
        {
            element_type = "div";
        }
        let element = document.createElement(element_type);
        header_container.appendChild(element);
        element.classList.add("sticky_header_entry");
        if (is_clickable)
        {
            element.href = url.href;
        }
        if (first)
        {
            element.style.textAlign = "left";
            first = false;
        }
        if ("short name" in data)
        {
            let short_name = data["short name"];    
            let long_long_element = document.createElement("div")
            element.appendChild(long_long_element);
            long_long_element.classList.add("text_abbreviation_long");
            long_long_element.textContent = name;
            
            let short_short_element = document.createElement("div")
            element.appendChild(short_short_element);
            short_short_element.classList.add("text_abbreviation_short");
            short_short_element.textContent = short_name;
        }
        else
        {
            element.textContent = name;
        }
    }
    
}