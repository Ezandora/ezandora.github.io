function leftPad(base_string:string, total_desired_length:number, padding_string:string)
{
    //there are more efficient algorithms for this, but we are only using this for very simple things
    let padding = "";

    while (base_string.length + padding.length < total_desired_length)
    {
        padding += padding_string;
    }
    if (padding.length > 0)
    {
        return padding + base_string;
    }
    else
    {
        return base_string;
    }
}

class BrowserCachedQueries
{
    jxl_tested = false;
    jxl_supported = false;
}

let __browser_cached_queries = new BrowserCachedQueries();

function browserUsingFirefoxWebEngine(): boolean
{
    if (typeof navigator === "undefined") return false;
    return navigator.userAgent.includes("Gecko/");
}

async function browserCanDecodeJPEGXL(): boolean
{
    if (__browser_cached_queries.jxl_tested)
        return __browser_cached_queries.jxl_supported;

    let result = false;

    try
    {
        //I tried using jon sneyers's minimum possible JPEG-XL file (12 bytes) but chromium cannot decode it. it can decode this:
        //correction! older chromium (152 when I tested it) couldn't decode it. 159 can! still using the seventeen-byte version test for now
        let jxl_data = new Blob([new Uint8Array([0xFF,0x0A,0x41,0x40,0x24,0x08,0x00,0x01,0x00,0x18,0x00,0x4B,0x18,0x8B,0x15,0x82,0x01])], { type: "image/jxl" }); //17-byte JPEG-XL
        (await createImageBitmap(jxl_data)).close();
        result = true;
    }
    catch (e)
    {
        console.log("Unable to decode JPEG-XL: " + e);
    }

    __browser_cached_queries.jxl_tested = true;
    __browser_cached_queries.jxl_supported = result;
    return __browser_cached_queries.jxl_supported;
}

function capitalizeFirstLetter(string: string)
{
    if (string.length === 0) return "";
    return string[0].toUpperCase() + string.slice(1);
}

function escapeHTMLEntities(string: string)
{
    //Inefficient, should use a single replace instead:
    string = string.replaceAll("&", "&amp;");
    string = string.replaceAll("<", "&lt;");
    string = string.replaceAll(">", "&gt;");
    string = string.replaceAll("\"", "&quot;");
    string = string.replaceAll("'", "&apos;");
    return string;
}

function getURLFilename(url:URL)
{
    //a hack, but it works, so...
    //FIXME probably find last / and create substring instead? we don't need the full array
    return url.pathname.split("/").pop();
}

//goal is to allow outputting the object to console.log() such that it is useful
function printableForm(object)
{
    let output_object = object;
    if (object instanceof Map)
    {
        output_object = Object.fromEntries(object);
    }
    else if (object instanceof XMLDocument)
    {
        let serializer = new XMLSerializer();
        output_object = serializer.serializeToString(object);
    }
    else if (object instanceof HTMLElement)
    {
        let result = [];
        if (object.id.length > 0)
            result.push(object.id);
        if (object.classList.value.length > 0)
            result.push(object.classList.value);
        return result.join(", ");
    }
    return JSON.stringify(output_object);
}

function randomRangei(lower: number, upper: number)
{
    return Math.floor(Math.random() * (upper - lower + 1)) + lower;
}

let __mobile_mode_switch_width = 1180;

class ScenarioLanguages
{
    languages = new Map<string, string>(); //language, path
}

class ScenarioInfo
{
    name = "";
    path = "";
    category = "";
    importance = "";
    version_subtitle_override = "";
    allow_version_sorting = false;
    versions = new Map<string, ScenarioLanguages>(); //version, language info
    default_version = "";
}

let __scenarios_info = new Map<string, ScenarioInfo>();
let __default_data = []; //fallback if we don't have an override in the current scenario

//Key is name of scenario.
//let __scenarios_old = new Map(); //Full JSON data of scenario.
//let __scenarios_base_urls: Map<string, URL> = new Map<string, URL>(); //Base URL of scenario.

let __setting_raster_using_svg = false;

let __screen_scaling: number = 1.0;

function getBaseURLOfScenario(scenario_name:string, version_id:string, language:string)
{
    //console.log("getBaseURLOfScenario(" + scenario_name + ", " + version_id + ", " + language + ")");
    let scenario_info = __scenarios_info.get(scenario_name);
    if (scenario_info.path.length > 0)
    {
        let base_url = new URL("scenarios/", window.location.href);
        base_url.pathname += scenario_info.path;
        if (!base_url.pathname.endsWith("/"))
            base_url.pathname += "/";
        return base_url;
    }
    let versions = scenario_info.versions;
    let languages = versions.get(version_id).languages;
    let path = "";
    if (languages.has("path"))
    {
        path = languages.get("path");
    }
    else
    {
        path = languages.get(language);
    }
    //console.log("versions = " + printableForm(versions));

    let base_url = new URL("scenarios/", window.location.href);
    base_url.pathname += path;
    if (!base_url.pathname.endsWith("/"))
        base_url.pathname += "/";
    //console.log("base_url = " + printableForm(base_url));
    return base_url;
}

function getCurrentBaseURL()
{
    return getBaseURLOfScenario(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language);
}

enum TerminalScreenLayoutMethod
{
    UNKNOWN = 0,

    LOG_ON_IMAGE_ABOVE_TEXT_BELOW = 1,
    LOG_OFF_IMAGE_ABOVE_TEXT_BELOW = 2,
    SCREEN_IMAGE_LEFT_TEXT_RIGHT = 3,
    SCREEN_IMAGE_RIGHT_TEXT_LEFT = 4,
    SCREEN_IMAGE_CENTER = 5,
    CHECKPOINT_LEFT_TEXT_RIGHT = 6,
    BRIEFING_TEXT = 7,
    INFORMATION_TEXT = 8
}

class MarginText
{
    header_left_text: string = "";
    header_right_text: string = "";
    footer_left_text: string = "";
    footer_right_text: string = "";

    public clone(): MarginText
    {
        let nmt = new MarginText();
        nmt.header_left_text = this.header_left_text;
        nmt.header_right_text = this.header_right_text;
        nmt.footer_left_text = this.footer_left_text;
        nmt.footer_right_text = this.footer_right_text;
        return nmt;
    }
}

class TerminalScreen
{
    margin_text: MarginText = new MarginText();

    /*header_left_text:string = "";
    header_right_text:string = "";
    footer_left_text:string = "";
    footer_right_text:string = "";*/
    image_url: URL = new URL("about:blank");
    checkpoint_id: number = -1;
    lines:string[] = [];
    line_comments:string[] = [];
    screen_layout_method: TerminalScreenLayoutMethod = TerminalScreenLayoutMethod.UNKNOWN; //0:
    public clone() : TerminalScreen
    {
        let ns = new TerminalScreen();
        ns.margin_text = this.margin_text.clone();
        ns.image_url = new URL(this.image_url);
        ns.checkpoint_id = this.checkpoint_id;
        ns.lines = this.lines.slice();
        ns.line_comments = this.line_comments.slice();
        ns.screen_layout_method = this.screen_layout_method;
        return ns;
    }
}

function TerminalScreenIsEmpty(screen: TerminalScreen) : boolean
{
    if (!screen) return true;
    if (screen.lines.length > 0) return false;
    if (screen.line_comments.length > 0) return false;
    if (screen.image_url.pathname.length > 0) return false;
    if (screen.checkpoint_id !== -1) return false;
    return true;
}

enum TerminalSectionType
{
    UNKNOWN = -1,
    UNFINISHED = 0,
    FINISHED = 1,
    FAILURE = 2,
    SUCCESS = 3
}

function TerminalSectionTypeToString(type: TerminalSectionType): string
{
    let base_string = TerminalSectionType[type]
    if (base_string.length === 0) return "";
    return base_string[0] + base_string.slice(1).toLowerCase();
}

enum TerminalSectionTeleportType
{
    UNKNOWN = 0,
    LEVEL = 1,
    POLYGON = 2
}

class TerminalSection
{
    screens: TerminalScreen[] = [];
    section_type: TerminalSectionType = TerminalSectionType.UNKNOWN;
    teleport_destination: number = -1;
    teleport_type: TerminalSectionTeleportType = TerminalSectionTeleportType.UNKNOWN;
    //teleport_description: string = "";
    tag_activate: number[] = [];
}

class Terminal
{
    sections: TerminalSection[] = [];
    id: number = -1;
}

class Level
{
    terminals: Terminal[] = [];
    level_id: number = -1;
}


class StorageMDXBLA
{
    strings_xml: Element;// = document.implementation.createDocument(null,null,null)
    levels_xml: Map<number,Element> = new Map<number,Element>();
}

class StorageBaseGame
{
    level_text: Map<number, string> = new Map<number, string>();
}


namespace PIDInstruction
{
    export enum InstructionType
    {
        UNKNOWN = -1,
        TEST_ENVIRONMENT = 0,
        TEST_VARIABLE = 1,
        SPEAK = 2,
        LISTEN = 3,
        SET_VARIABLE = 4,
        PERFORM_ACTION = 5 //shouldn't be here
    }

    export class TestEnvironment
    {
        target_instruction:number = -1;
        condition: string = "";
    }

    export class TestVariable
    {
        mask: number = 0;
        value: number = 0;
        target_instruction: number = -1;
    }

    export class Speak
    {
        comments: string[] = [""];
    }

    //This is arguably overcomplicated. Eliminate target_instruction and just take that from the words map?
    /*export class ListenWord
    {
        word: string = "";
        target_instruction: number = -1;
    }*/

    export class Listen
    {
        //words: Map <number, ListenWord[]> = new Map<number, ListenWord[]>();
        words: Map <number, string[]> = new Map<number, string[]>();
    }

    export class SetVariable
    {
        mask: number = 0;
        value: number = 0;
    }

    export class Instruction
    {
        position: number = -1;
        type: Type = InstructionType.UNKNOWN;
        operand: TestEnvironment | TestVariable | Speak | Listen | SetVariable | undefined = undefined;
    }
}

class PIDScript
{
    name: string = "";
    id: number = -1;
    corpse_type:string = "";
    instructions: PIDInstruction.Instruction[] = [];
    //instructions: Map <number, PIDInstruction.Instruction> = new Map<number, PIDInstruction.Instruction>();
    instructions_lookup = new Map<number, number>(); //maps instruction number to index in instructions. I suppose we could simply remap all the jumps at load...
}

class StoragePID
{
    scripts: PIDScript[] = [];
    script_id_to_script_indice = new Map<number, number>(); //index of scripts above
    scripts_on_level = new Map<number, number[]>(); //level id -> script id array
    item_name_index_to_picture_id = new Map<number, number>();
    strings: any;
    proper_nouns = new Map<string, boolean>();
    capslock_nouns = new Map <string, boolean>();
}

enum TerminalCollectionType
{
    UNKNOWN = 0,
    PID = 1,
    M1 = 2,
    M2 = 3,
    MDXBLA = 4,
}

function TerminalCollectionTypeIsBaseGame(type: TerminalCollectionType)
{
    return type === TerminalCollectionType.M1 || type === TerminalCollectionType.M2;
}

class TerminalCollection
{
    name: string = "";
    version: string = "";
    language:string = "";
    //"MDXBLA"
    //type:string = "";
    type: TerminalCollectionType = TerminalCollectionType.UNKNOWN;
    //Our type-specific storage object. Its type varies depending on which terminal type we are right now - MDXBLATerminals
    storage : StoragePID | StorageBaseGame | StorageMDXBLA = new StoragePID();
    //index_data = undefined;
    level_names: Map<number, string> = new Map<number, string>();
    level_indices: number[] = [];
    levels_with_pages: Map<number, boolean> = new Map<number, boolean>(); //level_index
    reverse_level_indices: Map<number, number> = new Map();
    levels_that_are_not_really_levels: Map<number, boolean> = new Map<number, boolean>(); //end game screens, miscellaneous translated text, that sort of thing

    chapter_names: Map<number, string> = new Map<number, string>();
    //level_display_names = []; //XBLA's internal XML files has a bunch of minor typos
    //level_index_for_name:Map<string,number> = new Map<string,number>();
    level: Level = new Level();
}

class ViewerSettings
{
    render_native_xbla: boolean = false;
    split_screens_due_to_line_limits: boolean = false;
}

class ViewerState
{
    terminal_collection = new TerminalCollection();
    settings: ViewerSettings = new ViewerSettings();
    level: number = -1;
    time_simulation: number = 100;

    scenario_data = []; //JSON

}

let __viewer_state = new ViewerState();

function lookupTranslatedString(terminal_lookup_string:string)
{
    let terminals:StorageMDXBLA = <StorageMDXBLA>__viewer_state.terminal_collection.storage;
    let looked_up_text_node = terminals.strings_xml.querySelector("STRING[_locID=" + JSON.stringify(terminal_lookup_string) + "]");
    let terminal_string = "";

    if (looked_up_text_node)
    {
        terminal_string = looked_up_text_node.textContent;
    }
    else
    {
        terminal_string = terminal_lookup_string;
    }
    return terminal_string;
}

/*function levelSelectChanged(event)
{
    let target_level = event.target.value;
    terminalDisplayLevel(target_level, 0);
}

function languageSelectChanged(event)
{
    let new_language = event.target.value;
    loadLevel(__viewer_state.terminal_collection.name, new_language, __viewer_state.level);
}*/

function lookupDefaultSettingPyramid(setting_name: string): any
{
    let results = [];
    if ("level override" in __viewer_state.scenario_data)
    {
        if (String(__viewer_state.level) in __viewer_state.scenario_data["level override"])
        {
            let per_level_overrides = __viewer_state.scenario_data["level override"][String(__viewer_state.level)];
            if (setting_name in per_level_overrides)
            {
                // console.log("lookupDefaultSetting(" + setting_name + ") found: " + printableForm(per_level_overrides[setting_name]));
                results.push(per_level_overrides[setting_name]);
            }
        }
    }

    if (setting_name in __viewer_state.scenario_data)
    {
        results.push(__viewer_state.scenario_data[setting_name])
    }
    if (setting_name in __default_data)
    {
        results.push(__default_data[setting_name]);
    }
    return results;
}

// let's say you have something like this:
// setting["STR#"][135][0]
// and you want different levels to be able to independently set that last index
// and combine the results
// so that default gives you an array, then it gets more and more fine-grained
// this is what that function creates.
function lookupDefaultSettingCombinePyramid(setting_name: string, key: string): any
{
    // console.log("lookupDefaultSettingCombinePyramid(" + setting_name + ", " + key + ")");
    let pyramid = lookupDefaultSettingPyramid(setting_name);
    let result = {};
    for (let i = pyramid.length - 1; i >= 0; i -= 1)
    {
        let pyramid_level = pyramid[i];
        if (!(key in pyramid_level))
            continue;
        let level_value = pyramid_level[key];
        for (let [k, v] of Object.entries(level_value))
        {
            result[k] = v;
        }
    }
    // console.log("result = " + printableForm(result));
    return result;
}

function lookupDefaultSetting(setting_name: string): any
{
    let results = lookupDefaultSettingPyramid(setting_name);
    if (results.length > 0)
        return lookupDefaultSettingPyramid(setting_name)[0];
    else
        return undefined;
}

let __saved_main_scroll_position = -1;
let __saved_menu_scroll_position = 0;
function menuButtonClicked()
{
    let main_flex_container = document.getElementById("terminal_main_flex_container");
    let popover_container = document.getElementById("terminal_configuration_popover");
    let hamburger_helper = document.getElementById("hamburger_helper");

    let display_inner_container = document.getElementById("terminal-display-inner-container");
    if (popover_container?.classList.contains("mobile-hide"))
    {
        //on:
        hamburger_helper.textContent = "Close";
        __saved_main_scroll_position = display_inner_container.scrollTop;
        main_flex_container.classList.add("mobile-hide");
        popover_container.classList.remove("mobile-hide");
        terminal_configuration_popover.scrollTo(0, __saved_menu_scroll_position);
    }
    else
    {
        //off
        hamburger_helper.textContent = "Menu";
        __saved_menu_scroll_position = terminal_configuration_popover.scrollTop;
        main_flex_container.classList.remove("mobile-hide");
        popover_container.classList.add("mobile-hide");
        display_inner_container.scrollTo(0, __saved_main_scroll_position);
    }
}
globalThis.menuButtonClicked = menuButtonClicked; //hack to prevent tree-shaking

function headerClicked()
{
    let popover_container = document.getElementById("terminal_configuration_popover");
    if (window.innerWidth < __mobile_mode_switch_width && popover_container?.classList.contains("mobile-hide"))
    {
        menuButtonClicked();
    }

    let levels_subtitles = document.querySelectorAll("[data-configuration-subtitle=\"levels\"]")
    //console.log("levels_subtitles = " + printableForm(levels_subtitles));
    //let scroll_target = levels_subtitle.getBoundingClientRect().top;
    //console.log("scroll_target = " + String(scroll_target));
    //configuration_element?.scrollTo(0, scroll_target);
    for (let subtitle of levels_subtitles)
        subtitle.scrollIntoView({ behavior: "instant", block: "start", inline: "nearest" });
}
globalThis.headerClicked = headerClicked; //hack to prevent tree-shaking

function switchToLanguage(new_language)
{
    //console.log("previous scroll height? " + document.getElementById("terminal_display").scrollHeight);
    let previous_page_position = window.scrollY;
    let terminal_display_element = document.getElementById("terminal_display");
    let previous_vertical_position = terminal_display_element?.scrollTop;

    let event_target:any = terminal_display_element;
    if (window.innerWidth < __mobile_mode_switch_width)
    {
        event_target = window;
    }

    //Safari will scroll up after relayout despite us using replaceChildren, so fix that:
    let starting_seconds = performance.now() / 1000.0;
    let event_listener = event_target.addEventListener("scroll", function ()
    {
        let current_seconds = performance.now() / 1000.0;
        if (current_seconds - starting_seconds > 1)
        {
            //don't bother
            return;
        }
        if (window.scrollY === 0)
        {
            if (window.innerWidth >= __mobile_mode_switch_width)
            {
                terminal_display_element?.scrollTo(0, previous_vertical_position);
            }
            else
            {
                //mobile:
                window.scrollTo(0, previous_page_position);
            }
        }
    }, {once: true});
    loadLevel(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, new_language, __viewer_state.level, -1);
    //console.log("previous_vertical_position = " + previous_vertical_position);
    document.getElementById("terminal_display")?.getBoundingClientRect();

    document.getElementById("terminal_display")?.offsetHeight;
    //console.log("scroll height? " + document.getElementById("terminal_display").scrollHeight);


    //console.log("scrollTop? " + document.getElementById("terminal_display")?.scrollTop);
    //document.getElementById("terminal_display")?.scrollTop;
    //document.getElementById("terminal_display")?.scrollTo(0, previous_vertical_position);

    //console.log("scroll to? " + previous_vertical_position);

    //this doesn't work in safari, unclear why:
    setTimeout(function () {
    }, 10);
}

/*
Operates on CLUT 130.
Which, according to screen_drawing.h, consists of:
-Weapon full [0]
-Weapon empty [1]
-Black [2]
-Inventory text [3]
-Inventory header background [4]
-Inventory background [5]
-Player colors [...]
-White [14]
-Invalid weapon [15]
-Terminal header ("border") background [16]
-Terminal header text [17]
-Base text color [18]
-Other text indices, which are curiously named purple, red, pink, aqua, yellow, brown, and blue.
*/

function lookupMacCLUTColor(color_index)
{
    //Assume XBLA uses different color:
    if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
        return convertMacCLUTToCSSColor(lookupDefaultSetting("clut 130")[color_index]);

    let clut_sRGB = lookupDefaultSettingCombinePyramid("clut sRGB", "130");
    if (clut_sRGB)
    {
        let color = clut_sRGB[color_index];
        if (color && color.length === 3)
        {
            return "color(srgb " + color.join(" ") + ")";
        }
    }
    //I generated the Display P3 CLUT values by using ColorSync Utility's calculator.
    //Tried using transicc, but it had Issues with 16-bit numbers.
    //Convert to 0-1:
    let lookup_key = "clut 130 Display P3";
    let color_space = "display-p3";
    if ("use sRGB" in __viewer_state.scenario_data)
    {
        lookup_key = "clut 130";
        color_space = "sRGB";
    }
    let clut_value = [];
    for (let x of lookupDefaultSetting(lookup_key)[color_index])
        clut_value.push(x / 65535.0);
    return "color(" + color_space + " " + clut_value.join(" ") + ")";
}

function lookupTerminalTextColor(color_index)
{
    return lookupMacCLUTColor(18 + color_index);
}

function convertMacCLUTToCSSColor(color_array)
{
    if (color_array.length !== 3) return "";
    //Old method, just use the values directly:
    //let color_specification = "rgb(" + Math.round(color_array[0] / 65535 * 255) + ", " + Math.round(color_array[1] / 65535 * 255) + ", " + Math.round(color_array[2] / 65535 * 255) + ")";

    //FIXME this also requires an Apple RGB -> sRGB or Display P3 or something conversion?
    //New method. Linearize the 1.8 gamma, then convert it to sRGB 2.2 gamma:
    //Note: this is incorrect, we aren't doing the Apple RGB -> sRGB ICC profile conversion, which is complicated.
    let sRGB_color_array = [0.0, 0.0, 0.0];
    for (let i = 0; i < 3; i += 1)
    {
        let linear_value = Math.pow(color_array[i] / 65535.0, 1.8007813091844582); //1.8007813091844582 from AppleRGB.icc
        let sRGB_value = 0.0;
        //sRGB uses a piecewise function for linear conversions
        //source: https://en.wikipedia.org/wiki/SRGB
        if (linear_value <= 0.0031308)
        {
            sRGB_value = linear_value * 12.92;
        }
        else
        {
            sRGB_value = 1.055 * Math.pow(linear_value, 1.0 / 2.4) - 0.055;
        }
        sRGB_value = Math.round(sRGB_value * 255.0);
        sRGB_color_array[i] = sRGB_value;
    }
    //console.log("Color " + printableForm(color_array) + " converts to " + printableForm(sRGB_color_array));
    return "rgb(" + String(sRGB_color_array[0]) + ", " + String(sRGB_color_array[1]) + ", " + String(sRGB_color_array[2]);
}

function getTerminalImageDimensions(image_url:URL): number[]
{
    let image_filename = getURLFilename(image_url);
    if (image_filename in __viewer_state.scenario_data["media dimensions"])
    {
        return __viewer_state.scenario_data["media dimensions"][image_filename];
    }
    //try again with direct ancestor:
    image_filename = image_url.pathname.split("/").slice(-2).join("/");
    if (image_filename in __viewer_state.scenario_data["media dimensions"])
    {
        return __viewer_state.scenario_data["media dimensions"][image_filename];
    }

    return [0, 0];
}

function updateTerminalImageDimensions(image_element: HTMLImageElement, image_url: URL, within_terminal:boolean): number[]
{
    let image_dimensions = getTerminalImageDimensions(image_url);

    /*if (within_terminal)
    {
        if (image_dimensions[0] > 640)
        {
            image_dimensions[0] = 640;
        }
    }*/
    if (image_dimensions[0] > 0)
    {
        image_element.width = image_dimensions[0];
    }
    if (image_dimensions[1] > 0)
    {
        image_element.height = image_dimensions[1];
    }
    return image_dimensions;
}

function constructTerminalImageURL(image_base_url: URL, lookup_name: string, from_atque:boolean)
{
    let image_url = new URL(image_base_url);
    if (from_atque && /^[0123456789]/.test(lookup_name))
        lookup_name = leftPad(lookup_name, 5, "0");
    image_url.pathname += lookup_name;
    if ("media mapping" in __viewer_state.scenario_data && lookup_name in __viewer_state.scenario_data["media mapping"])
    {
        image_url.pathname += "." + __viewer_state.scenario_data["media mapping"][lookup_name];
    }
    else// if (!image_url.pathname.includes("."))
    {
        let file_name = image_url.pathname.substring(image_url.pathname.lastIndexOf("/") + 1);
        //console.log("file_name = " + printableForm(file_name));
        if (!file_name.includes("."))
        {
            image_url.pathname += ".jxl";
        }
    }
    return image_url;
}

function updateTerminalScaleFactor()
{
    if (true)
        return;
    let terminal_display_element = document.getElementById("terminal_display");
    /*let terminal_screens = document.getElementsByClassName("terminal_screen");
    let terminal_screen_width = 640.0 * 2.0;
    if (terminal_screens.length > 0)
    {
        terminal_screen_width = terminal_screens[0].scrollWidth;
    }*/
    let terminal_display_width = terminal_display_element.getBoundingClientRect().width;
    //console.log("terminal_display_width = " + terminal_display_width + ", terminal_screen_width = " + terminal_screen_width);

    let terminal_specified_width = 640.0;
0
    //if (!__setting_raster_using_svg)
    terminal_specified_width *= __screen_scaling;
    let terminal_scale_factor = (terminal_display_width) / (terminal_specified_width); //FIXME this is so wrong

    terminal_scale_factor = Math.max(1.0, terminal_scale_factor);
    document.documentElement.style.setProperty("--terminal-scale-factor", String(terminal_scale_factor));

    /*let terminal_display_element = document.getElementById("terminal_display");
    let terminal_width = Math.min(window.innerWidth, terminal_display_element.scrollWidth);
    //let terminal_scale_factor_original = terminal_width / 640.0;
    let terminal_scale_factor = (terminal_width - 40.0) / (2.0 * 640.0); //FIXME this is not correct
    terminal_scale_factor = Math.min(10.0, terminal_scale_factor);
    terminal_scale_factor = Math.max(0.01, terminal_scale_factor);
    console.log("terminal_width = " + terminal_width + " terminal_scale_factor = " + terminal_scale_factor);
    document.documentElement.style.setProperty("--terminal-scale-factor", String(terminal_scale_factor));
    if (terminal_scale_factor < 1.0)
    {
        terminal_display_element?.style.width = String(Math.ceil(100.0 / terminal_scale_factor)) + "%";
    }
    else
    {
        terminal_display_element?.style.width = "";
    }*/
}


/*function recalculateTerminalHeaderHeight()
{
    //or scrollHeight
    let header_height = document.getElementsByClassName("terminal-header")[0].getBoundingClientRect().height;
    //console.log("header_height = " + header_height);
    let terminal_header_height = String(Math.floor(header_height)) + "px";
    //console.log("terminal_header_height = " + terminal_header_height);
    document.documentElement.style.setProperty("--terminal-header-height", terminal_header_height);
}*/

/*function resizeEventFired(event)
{
    recalculateTerminalHeaderHeight();
}*/
//globalThis.resizeEventFired = resizeEventFired; //hack to prevent tree-shaking

//One bind per key, at the moment.
//Changable if we really care.
let __keydown_event_bindings = new Map();

function bindFunctionForKeydown(key: string, f)
{
    __keydown_event_bindings.set(key, f);
}

function keydownEventFired(event:KeyboardEvent)
{
    //Reject any keydowns with meta keys; assume those are commands to the browser.
    //(relevant: the shortcut to change tabs is command-shift-left and right; if we don't do this, we'll change levels while changing tabs)
    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
        return;
    if (__keydown_event_bindings.has(event.key))
        __keydown_event_bindings.get(event.key)(event);
}

globalThis.keydownEventFired = keydownEventFired; //hack to prevent tree-shaking

function loadLevelByIndexDelta(delta: number)
{
    if (!__viewer_state.terminal_collection.reverse_level_indices.has(__viewer_state.level))
        return;
    if (delta === 0) return;

    let new_level_id:number = __viewer_state.level;
    if (true)
    {
        let reverse_index: number = __viewer_state.terminal_collection.reverse_level_indices.get(__viewer_state.level);


        while (true)
        {
            //Increment until we reach the end of levels, or we find a level with a page:
            reverse_index += delta;
            if (reverse_index < 0) return;
            if (reverse_index >= __viewer_state.terminal_collection.level_indices.length) return;
            new_level_id = __viewer_state.terminal_collection.level_indices[reverse_index];
            if (!__viewer_state.terminal_collection.levels_with_pages.has(new_level_id))
                continue;
            else
               break;
        }
    }
    else if (true)
    {
    }
    //console.log("__viewer_state.level = " + String(__viewer_state.level) + " reverse_index = " + String(reverse_index) + " new_reverse_index = " + String(new_reverse_index) + " new_level_id = " + String(new_level_id));
    if (new_level_id !== __viewer_state.level)
        loadLevel(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, new_level_id, -1);
}

function leftArrowKeydown(event)
{
    //loadLevel(preferred_scenario_name: string, language: string, level_id: number, terminal_id: number, terminal_mode_id: number = 0)
    loadLevelByIndexDelta(-1);
}
globalThis.leftArrowKeydown = leftArrowKeydown; //hack to prevent tree-shaking


function rightArrowKeydown(event)
{
    loadLevelByIndexDelta(1);
}
globalThis.rightArrowKeydown = rightArrowKeydown; //hack to prevent tree-shaking

function scrollToTerminal(terminal: number, terminal_section: number)
{
    //console.log("scrollToTerminal(" + String(terminal) + ", " + String(terminal_section) + ")");
    //let terminal_info_targeting_element = document.getElementById(getTerminalInfoId(terminal, true));
    let terminal_info_targeting_element = document.getElementById(getTerminalSectionInfoId(terminal, terminal_section, true))
    let targeting_element_is_section = true;
    if (!terminal_info_targeting_element)
    {
        terminal_info_targeting_element = document.getElementById(getTerminalInfoId(terminal, true));
        targeting_element_is_section = false;
    }
    //console.log("scrolling to element " + terminal_info_targeting_element.id);
    let terminal_header = document.getElementsByClassName("terminal-header")[0];
    let terminal_display_element = document.getElementsByClassName("terminal-display-inner-container")[0]; //document.getElementById("terminal-display-supercontainer").children[0];

    //let terminal_display_element = document.getElementsByClassName("terminal-display-midcontainer")[0]
    //console.log("terminal_info_element = " + printableForm(terminal_info_element) + " terminal_header = " + printableForm(terminal_header) + " terminal_display_element = " + printableForm(terminal_display_element));
    let in_mobile_mode: boolean = (window.innerWidth < __mobile_mode_switch_width);
    let scroll_target = 0;
    if (terminal === -1)
    {
        /*if (in_mobile_mode && terminal_display_element)
        {
            scroll_target = terminal_display_element.getBoundingClientRect().top;
        }
        else
        {
            scroll_target = 0;
        }*/
    }
    else if (!targeting_element_is_section)
    {
        //Specific handling is needed for terminal targeting elements that aren't for a specific section, or we get very minor alignment issues.
        if (terminal_info_targeting_element && terminal_header)
        {
            scroll_target = terminal_info_targeting_element.getBoundingClientRect().top;
            if (!in_mobile_mode)
            {
                //scroll_target -= terminal_header.getBoundingClientRect().bottom;
            }
            else
            {
                //scroll_target -= terminal_header.getBoundingClientRect().height;
            }
        }
        //console.log("2 - " + String(scroll_target));
    }
    else
    {
        let terminal_info_element = document.getElementById(getTerminalInfoId(terminal));
        //let subtitle_element = document.getElementById(getTerminalSectionInfoId(terminal, terminal_section, false));
        let subtitle_targeting_element = document.getElementById(getTerminalSectionInfoId(terminal, terminal_section, true));
        //console.log("scrolling to section " + printableForm(target_subtitle_element));
        if (subtitle_targeting_element && terminal_info_element && terminal_header)
        {
            //console.log("client rect = " + printableForm(subtitle_client_rect));
            scroll_target = subtitle_targeting_element.getBoundingClientRect().top;
            //- terminal_info_targeting_element?.getBoundingClientRect().height;
            //off by +72 pixels. why?
            //console.log("step one: " + printableForm(scroll_target));
            if (!in_mobile_mode)
            {
                //scroll_target -= terminal_display_element?.getBoundingClientRect().top;
                //scroll_target -= terminal_header.getBoundingClientRect().bottom;// - target_terminal_info_element.getBoundingClientRect().height;
                //scroll_target -= terminal_header.getBoundingClientRect().height + terminal_info_element.getBoundingClientRect().height;
                scroll_target -= terminal_info_element.getBoundingClientRect().height;
            }
        }
        //console.log("3 - " + String(scroll_target));
    }
    //console.log("scroll_target before correction = " + scroll_target);
    if (!in_mobile_mode || true)
    {
        scroll_target += terminal_display_element?.scrollTop;
    }
    //console.log("scroll_target before window.scrollY = " + scroll_target);
    scroll_target += window.scrollY;

    //console.log("Scrolling to " + String(scroll_target));
    //if (scroll_target !== -1)
    if (true)
    {
        //console.log("scroll to: " + String(scroll_target));
        if (!in_mobile_mode || true)
        {
            terminal_display_element?.scrollTo(
                {
                    top: scroll_target,
                    behavior: "instant"
                });
        }
        else
        {
            window.scrollTo(
                {
                    top: scroll_target,
                    behavior: "instant"
                });
        }
    }
    updatePageURLToSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, __viewer_state.level, terminal, terminal_section);
}

function updateLeftSidebar()
{
    /*let configuration_container = document.getElementById("terminal_configuration_container");*/


    let configuration_element_fragment = new DocumentFragment();

    if (false)
    {
        for (let color_index = 0; color_index <= 7; color_index += 1)
        {
            let element = document.createElement("div");
            element.style.color = lookupTerminalTextColor(color_index);
            element.textContent = "This is color #" + String(color_index);
            configuration_element_fragment?.appendChild(element);
        }
    }

    let link_container = document.createElement("div");
    link_container.style.display = "flex";
    link_container.style.justifyContent = "center";
    configuration_element_fragment?.appendChild(link_container);

    let lists_container = document.createElement("div");
    configuration_element_fragment?.appendChild(lists_container);
    lists_container.classList.add("terminal-configuration-lists-container");
    // lists_container.style.justifySelf = "center";


    let home_link = document.createElement("a");
    home_link.style.color = "var(--color-background)";
    home_link.style.textDecoration = "none";
    home_link.classList.add("configuration-subtitle");
    home_link.href = "/";
    home_link.style.fontSize = "1.5em";
    home_link.style.width = "100%";
    home_link.textContent = "Home";
    link_container.appendChild(home_link);

    //__sources:
    let scenarios_element = document.createElement("div");
    lists_container.appendChild(scenarios_element);
    scenarios_element.classList.add("configuration-type-container");
    if ("configuration color overrides" in __viewer_state.scenario_data && "scenarios" in __viewer_state.scenario_data["configuration color overrides"])
    {
        scenarios_element.style.color = __viewer_state.scenario_data["configuration color overrides"]["scenarios"];
    }
    else
    {
        scenarios_element.style.color = lookupTerminalTextColor(2);
    }
    //scenarios_element.style.backgroundColor = "hsl(0, 100%, 10%)";
    //scenarios_element.style.setProperty("--configuration-background-hue", "0");
    scenarios_element.style.setProperty("--configuration-color", scenarios_element.style.color);

    let createSubtitleElement = function(text, parent_element)
    {
        let title_element = document.createElement("div");
        title_element.textContent = text;
        title_element.classList.add("configuration-subtitle");
        title_element.style.fontSize = "1.5em";
        title_element.dataset.configurationSubtitle = text.toLowerCase();
        parent_element.appendChild(title_element);
    };

    let createConfigurationButton = function (parent_container:HTMLElement, description:string, clickable:boolean, scenario:string, version:string, language:string, level_index:number, terminal_index:number, section:number)
    {
        let element_type = "div";
        if (clickable)
            element_type = "a";
        let element = document.createElement(element_type);
        parent_container.appendChild(element);
        element.textContent = description;
        element.classList.add("configuration-button");
        if (clickable)
        {
            element.classList.add("clickable");
            element.href = makeURLForSearchParams(scenario,version,language,level_index,terminal_index,section).href;
        }
        else
        {
            element.classList.add("configuration-button-selected");
        }

        if (clickable)
        {
            if (scenario === __viewer_state.terminal_collection.name && version === __viewer_state.terminal_collection.version && language !== __viewer_state.terminal_collection.language)
            {
                element.addEventListener("click", function (e) {
                    switchToLanguage(language); e.preventDefault();
                });
            }
            else if (scenario === __viewer_state.terminal_collection.name && version !== __viewer_state.terminal_collection.version)
            {
                element.addEventListener("click", function (e) {
                    let terminal_display_element = document.getElementById("terminal_display");
                    let scroll_position = terminal_display_element.scrollTop;
                    //console.log("scroll_position = " + String(scroll_position));
                    loadLevel(scenario, version, language, level_index, terminal_index, section); e.preventDefault();
                    //terminal_display_element.scrollTo(0, scroll_position);
                    //this is so bad, think of a better way to do this:
                    //setTimeout(function () {

                    //hack, hack!
                    //FIXME make it test against where the scroll position is and such
                    requestAnimationFrame(function () {
                        requestAnimationFrame(function () {
                            terminal_display_element.scrollTo(0, scroll_position);
                        });
                    });
                    //}, 50);
                });
            }
            else
            {
                element.addEventListener("click", function (e) {
                    loadLevel(scenario, version, language, level_index, terminal_index, section); e.preventDefault();
                });
            }
        }


        return element;
    }


    createSubtitleElement("Scenarios", scenarios_element);
    let scenarios_by_type = new Map<string, ScenarioInfo[]>();
    for (let [key, scenario_info] of __scenarios_info)
    {
        if (!scenarios_by_type.has(scenario_info.category))
        {
            scenarios_by_type.set(scenario_info.category, []);
        }
        scenarios_by_type.get(scenario_info.category)?.push(scenario_info);
    }

    for (let [creator, scenarios] of scenarios_by_type)
    {
        //for (let [key, scenario_info] of __scenarios_info)

        let element = document.createElement("div");
        element.style.fontWeight = "bold";
        element.classList.add("configuration-subtitle"); //FIXME change to entry?
        element.textContent = creator;
        //element.style.backgroundColor = "black";
        scenarios_element.appendChild(element);
        for (let scenario_info of scenarios)
        {
            let scenario_button = createConfigurationButton(scenarios_element,
                scenario_info.name,
                (scenario_info.name !== __viewer_state.terminal_collection.name),
                scenario_info.name,
                "",
                __viewer_state.terminal_collection.language,
                "",
                -1,
                0
            );
            if (scenario_info.name === "Divine Twilight")
            {
                scenario_button.style.setProperty("--configuration-color", "white");
                scenario_button.style.color = "white";
            }
        }
    }

    let midpoint_container = document.createElement("div");
    lists_container.appendChild(midpoint_container);

    let scenario_info = __scenarios_info.get(__viewer_state.terminal_collection.name);
    let versions = scenario_info?.versions;
    if (versions.size > 1)
    {
        let versions_element = document.createElement("div");
        midpoint_container.appendChild(versions_element);
        versions_element.classList.add("configuration-type-container");
        if ("configuration color overrides" in __viewer_state.scenario_data && "versions" in __viewer_state.scenario_data["configuration color overrides"])
        {
            versions_element.style.color = __viewer_state.scenario_data["configuration color overrides"]["versions"];
        }
        else
        {
            versions_element.style.color = lookupTerminalTextColor(5);
        }
        //versions_element.style.backgroundColor = "hsl(0, 100%, 10%)";
        //versions_element.style.setProperty("--configuration-background-hue", "0");
        versions_element.style.setProperty("--configuration-color", versions_element.style.color);

        let version_name = "Versions";
        console.log("scenario_info = " + printableForm(scenario_info));
        if (scenario_info.version_subtitle_override.length > 0)
        {
            version_name = scenario_info.version_subtitle_override;
        }
        createSubtitleElement(version_name, versions_element);
        let iterating_array = Array.from(versions?.keys());
        if (scenario_info.allow_version_sorting === true)
        {
            iterating_array = iterating_array.sort();
        }
        for (let version of iterating_array)
        {
            let json_path = versions[version];
            createConfigurationButton(versions_element,
                version,
                (__viewer_state.terminal_collection.version !== version),
                __viewer_state.terminal_collection.name,
                version,
                __viewer_state.terminal_collection.language,
                __viewer_state.level,
                -1,
                -1
            );
        }
    }

    let language_names = new Map<string,boolean>();
    //let current_scenario = __scenarios_old.get(__viewer_state.terminal_collection.name);
    let languages:ScenarioLanguages = __scenarios_info.get(__viewer_state.terminal_collection.name)?.versions.get(__viewer_state.terminal_collection.version);
    if (languages && languages.languages)
    {
        for (let [language_name, language_path] of languages.languages)
        {
            if (language_name === "path") continue;
            language_names.set(language_name, true);
        }
    }
    if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
    {
        Object.keys(__viewer_state.scenario_data["languages"]).forEach(language_name => {
            language_names.set(language_name, true);
        });
    }
    if (language_names.size > 1 || !language_names.has("English"))
    {
        //configuration_element?.appendChild(document.createElement("hr"));
        //languages:
        let languages_element = document.createElement("div");
        midpoint_container.appendChild(languages_element);
        languages_element.classList.add("configuration-type-container");

        if ("configuration color overrides" in __viewer_state.scenario_data && "languages" in __viewer_state.scenario_data["configuration color overrides"])
        {
            languages_element.style.color = __viewer_state.scenario_data["configuration color overrides"]["languages"];
        }
        else
        {
            languages_element.style.color = lookupTerminalTextColor(4);
        }
        //languages_element.style.backgroundColor = "hsl(186, 100%, 10%)";
        //languages_element.style.setProperty("--configuration-background-hue", "186");
        languages_element.style.setProperty("--configuration-color", languages_element.style.color);

        createSubtitleElement("Languages", languages_element);
        //console.log("__viewer_state.current_scenario_data = " + printableForm(__viewer_state.current_scenario_data));
        //Object.keys(__viewer_state.scenario_data["languages"]).forEach(language_name =>
        //for (let [language_name, language_path] of languages.languages)
        for (let [language_name, ignore] of language_names)
        {
            let language_native_name = lookupDefaultSetting("language native names")[language_name];
            let display_name = language_name;
            if (language_native_name)
                display_name = language_name + " / " + language_native_name;
            if (language_name === language_native_name) //English
                display_name = language_name;

            createConfigurationButton(languages_element,
                display_name,
                (language_name !== __viewer_state.terminal_collection.language),
                __viewer_state.terminal_collection.name,
                __viewer_state.terminal_collection.version,
                language_name,
                __viewer_state.level,
                -1,
                -1
            );

            /*let element = document.createElement("div");

            if (true)
            {
                element.textContent = display_name;
            }
            else
            {
                element.style.display = "flex";
                element.style.justifyContent = "space-between";
                let language_left_element = document.createElement("div");
                element.appendChild(language_left_element);
                language_left_element.textContent = language_name;
                if (language_name !== language_native_name)
                {
                    let language_right_element = document.createElement("div");
                    language_right_element.textContent = language_native_name;
                    element.appendChild(language_right_element);
                }
                else
                {
                    //element.style.textAlign = "center";
                }
            }

            element.classList.add("configuration-button");
            if (language_name !== __viewer_state.terminal_collection.language)
            {
                element.addEventListener("click", function() {switchToLanguage(language_name);});
                element.classList.add("clickable");
            }
            else
            {
                element.classList.add("configuration-button-selected");
            }
            languages_element.appendChild(element);*/
        }
    }
    //configuration_element?.appendChild(document.createElement("hr"));
    //levels:
    if (__viewer_state.terminal_collection.level_indices.length > 0)
    {
        let levels_element = document.createElement("div");
        midpoint_container.appendChild(levels_element);
        levels_element.classList.add("configuration-type-container");

        if ("configuration color overrides" in __viewer_state.scenario_data && "levels" in __viewer_state.scenario_data["configuration color overrides"])
        {
            levels_element.style.color = __viewer_state.scenario_data["configuration color overrides"]["levels"];
        }
        else
        {
            levels_element.style.color = lookupTerminalTextColor(0);
        }
        //levels_element.style.backgroundColor = "hsl(120, 100%, 10%)";
        //levels_element.style.setProperty("--alternate-configuration-button-background-color", "hsl(120, 100%, 6%");
        //levels_element.style.setProperty("--configuration-background-hue", "120");
        levels_element.style.setProperty("--configuration-color", levels_element.style.color);
        let number_of_digits_for_levels = __viewer_state.terminal_collection.level_names.size > 0 ? Math.floor(Math.log10(__viewer_state.terminal_collection.level_names.size) + 1) : 0;
        levels_element.style.setProperty("--level-number-width", String(number_of_digits_for_levels) + "ch");
        /*levels_element.style.textAlign = "left";*/
        createSubtitleElement("Levels", levels_element);
        //for (let level_index = 0; level_index < __viewer_state.terminal_collection.level_names.size; level_index += 1)
        //for (let [level_index, level_name] of __viewer_state.terminal_collection.level_names)
        //console.log("chapter names = " + printableForm(__viewer_state.terminal_collection.chapter_names));
        let chapter_container = document.createElement("div");
        levels_element.appendChild(chapter_container);
        for (let level_index of __viewer_state.terminal_collection.level_indices)
        {
            if (__viewer_state.terminal_collection.chapter_names.has(level_index))
            {
                chapter_container = document.createElement("div");
                levels_element.appendChild(chapter_container);
                //console.log("chapter " + __viewer_state.terminal_collection.chapter_names.get(level_index));
                let element = document.createElement("div");
                element.style.fontWeight = "bold";
                element.classList.add("configuration-subtitle"); //FIXME change to entry?
                element.textContent = __viewer_state.terminal_collection.chapter_names.get(level_index);
                //element.style.backgroundColor = "black";
                chapter_container.appendChild(element);
            }
            let level_name = __viewer_state.terminal_collection.level_names.get(level_index);
            //let level_name = __viewer_state.terminal_collection.level_names.get(level_index);
            //let level_display_name = __viewer_state.terminal_collection.level_display_names[level_index];

            let level_is_clickable: boolean = true;
            let level_is_selected: boolean = false;
            //console.log("levels_with_pages = " + printableForm(__viewer_state.terminal_collection.levels_with_pages));
            if (!__viewer_state.terminal_collection.levels_with_pages.has(level_index))
            {
                level_is_clickable = false;
            }
            if (level_index == __viewer_state.level)
            {
                level_is_clickable = false;
                level_is_selected = true;
            }

            let element_type = "div";
            if (level_is_clickable)
                element_type = "a";

            let element = document.createElement(element_type);
            //element.textContent = "#" + String(level_index + 1) + " " + level_name;
            element.classList.add("configuration-button");
            element.classList.add("configuration-level-button");
            /*element.style.gap = "0.5em";*/
            if (level_is_clickable)
            {
                element.classList.add("clickable");
                element.href = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, level_index, -1, 0);
                element.addEventListener("click", function (e) { loadLevel(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, level_index, -1); e.preventDefault(); });
            }
            else if (level_is_selected)
            {
                element.classList.add("configuration-button-selected");
            }
            else
            {
                element.classList.add("configuration-button-deactivated");
            }
            //element.textContent = "#" + leftPad(String(level_index + 1), __viewer_state.terminal_collection.level_names.size > 0 ? Math.floor(Math.log10(__viewer_state.terminal_collection.level_names.size) + 1) : 0, "0") + " " + level_name;
            //element.textContent = String(level_index + 1) + ". " + level_name;
            chapter_container.appendChild(element);

            //Split these up into two flexbox elements, that way the level name indents automatically:

            //level_number_element.innerHTML = leftPad("", (number_of_digits_for_levels + 2) * 6, "&nbsp;");

            //level_number_element.style.display = "inline-block";
            let inverse_level_index = -(__viewer_state.terminal_collection.level_names.size - level_index);
            //console.log("level_index = " + printableForm(level_index) + " inverse_level_index = " + printableForm(inverse_level_index) + " __viewer_state.terminal_collection.level_names.size = " + printableForm(__viewer_state.terminal_collection.level_names.size));
            if (!__viewer_state.terminal_collection.levels_that_are_not_really_levels.has(level_index) && !__viewer_state.terminal_collection.levels_that_are_not_really_levels.has(inverse_level_index) && level_index < 256 && level_index >= 0)
            {
                let level_number_element = document.createElement("div");
                //level_number_element.innerHTML = leftPad(String(level_index + 1), number_of_digits_for_levels, "&nbsp;") + "&nbsp;";
                //level_number_element.style.fontFamily = "monospace";
                level_number_element.classList.add("configuration-level-number")
                level_number_element.textContent = String(level_index + 1);
                /*level_number_element.style.textAlign = "right";
                level_number_element.style.width = String(number_of_digits_for_levels) + "ch";
                level_number_element.style.paddingRight = "1ch";*/

                element.appendChild(level_number_element);
            }
            //level_number_element.innerHTML = String(level_index + 1) + ".&nbsp;";
            //level_number_element.style.fontWeight = "bold";
            //level_number_element.style.fontSize = "0.8em";

            let level_name_element = document.createElement("div");
            //level_name_element.style.display = "inline-block";
            level_name_element.textContent = level_name;
            //level_name_element.style.textAlign = "right";
            //level_name_element.style.flexGrow = 1;
            element.appendChild(level_name_element);

            if (level_index === __viewer_state.level)
            {
                let container = document.createElement("div");
                chapter_container.appendChild(container);
                //container.style.backgroundColor = "inherit";
                container.classList.add("configuration-level-terminals-container");
                chapter_container.appendChild(document.createElement("div")); //create blank div so the nth-child matches up correctly
                //Show terminals:

                let terminal_ids = [];
                let terminal_names_override = [];
                let terminal_sections = [];
                for (let terminal of __viewer_state.terminal_collection.level.terminals)
                {
                    terminal_ids.push(terminal.id);
                    terminal_names_override.push("");
                    terminal_sections.push(terminal.sections);
                }
                if (__viewer_state.terminal_collection.type === TerminalCollectionType.PID && __viewer_state.terminal_collection.storage.scripts_on_level.has(level_index))
                {
                    for (let script_id of __viewer_state.terminal_collection.storage.scripts_on_level.get(level_index))
                    {
                        let script = __viewer_state.terminal_collection.storage.scripts[__viewer_state.terminal_collection.storage.script_id_to_script_indice.get(script_id)];
                        let name = script.name;
                        if (name.length === 0)
                            name = "Previously Living Sentient Being";
                        terminal_ids.push(script_id);
                        terminal_names_override.push(name);
                        terminal_sections.push([]);
                    }
                }
                //console.log("terminal_ids = " + printableForm(terminal_ids));

                //for (let terminal of __viewer_state.terminal_collection.level.terminals)
                let max_terminal_id = 0;
                for (let i = 0; i < terminal_ids.length; i += 1)
                {
                    let terminal_id = terminal_ids[i];
                    if (terminal_id > max_terminal_id)
                        max_terminal_id = terminal_id;
                }
                for (let i = 0; i < terminal_ids.length; i += 1)
                {
                    if ("omit terminal header" in __viewer_state.scenario_data)
                    {
                        break;
                    }
                    let terminal_id = terminal_ids[i];

                    if (i < __viewer_state.terminal_collection.level.terminals.length)
                    {
                        let terminal = __viewer_state.terminal_collection.level.terminals[i];
                        if (terminal.sections.length === 0)
                        {
                            continue;
                        }
                    }

                    let terminal_section = terminal_sections[i];
                    let terminal_name_override = terminal_names_override[i];
                    let element_2 = document.createElement("a");
                    container.appendChild(element_2);
                    element_2.classList.add("configuration-button");
                    element_2.classList.add("configuration-terminal-link");
                    let terminal_name = ""; //"Terminal " + String(terminal_id);


                    /*if ("Terminal names" in __viewer_state.scenario_data)
                    {
                        if (annotation_lookup in __viewer_state.scenario_data["Terminal names"])
                        {
                            let terminal_name = __viewer_state.scenario_data["Terminal names"][annotation_lookup];
                            terminal_name = annotation_lookup;
                        }
                    }*/
                    {
                        //Look up intro text:
                        //console.log("terminal_section = " + printableForm(terminal_section));
                        let done = false;
                        for (let section of terminal_section)
                        {
                            if (done) break;
                            if (section.screens.length === 0) continue;
                            for (let screen of section.screens)
                            {
                                if (done) break;
                                if (screen.screen_layout_method !== TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW) continue;
                                let first_line = "";
                                if (screen.lines.length > 0)
                                    first_line = screen.lines[0];
                                if (first_line.length > 0)
                                {
                                    terminal_name = stripControlCodes(first_line);
                                    done = true;
                                    break;
                                }
                            }
                        }
                    }
                    //Check terminal name:
                    if (terminal_name_override.length > 0)
                    {
                        terminal_name = terminal_name_override;
                    }
                    if ("Terminal annotations" in __viewer_state.scenario_data)
                    {
                        let annotation_lookup = leftPad(String(__viewer_state.level), 2, "0") + "-" + leftPad(String(terminal_id), 2, "0");
                        if (annotation_lookup in __viewer_state.scenario_data["Terminal annotations"])
                        {
                            let terminal_annotation = __viewer_state.scenario_data["Terminal annotations"][annotation_lookup];
                            terminal_name += " (" + terminal_annotation + ")";
                        }
                    }
                    if (terminal_name.length == 0)
                    {
                        terminal_name = "Terminal";
                    }
                    {
                        //FIXME convert these into css classes
                        let flex_container = document.createElement("div");
                        flex_container.style.display = "flex";
                        flex_container.style.flexDirection = "row";
                        flex_container.style.gap = "1ch";
                        element_2.appendChild(flex_container);
                        let id_container = document.createElement("div");
                        flex_container.appendChild(id_container);
                        if (__viewer_state.terminal_collection.type === TerminalCollectionType.PID)
                        {
                            id_container.style.width = "2ch";
                            id_container.textContent = String(terminal_id - 127);
                        }
                        else
                        {
                            if (max_terminal_id >= 10)
                                id_container.style.width = "2ch"; //missed island
                            else
                                id_container.style.width = "1ch";
                            id_container.textContent = String(terminal_id);
                        }
                        let name_container = document.createElement("div");
                        flex_container.appendChild(name_container);
                        name_container.style.overflowWrap = "anywhere";
                        name_container.textContent = terminal_name;
                    }
                    element_2.classList.add("clickable");
                    element_2.href = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, __viewer_state.level, terminal_id, 0)
                    element_2.addEventListener("click", function (e) { scrollToTerminal(terminal_id, 0); e.preventDefault(); });
                    if (terminal_section.length > 1)
                    {
                        for (let section of terminal_section)
                        {
                            let element_3 = document.createElement("a");
                            container.appendChild(element_3);
                            element_3.classList.add("configuration-button");
                            element_3.classList.add("configuration-terminal-link");
                            element_3.classList.add("configuration-terminal-section-link");
                            element_3.textContent = String(TerminalSectionTypeToString(section.section_type));
                            element_3.classList.add("clickable");
                            element_3.addEventListener("click", function (e) { scrollToTerminal(terminal_id, section.section_type); e.preventDefault(); });
                            element_3.href = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, __viewer_state.level, terminal_id, section.section_type);
                        }
                    }
                }
            }
        }
    }


    let configuration_element = document.getElementById("terminal_configuration");
    configuration_element?.replaceChildren(configuration_element_fragment);

    let popover_element = configuration_element?.cloneNode(true);
    popover_element.id = "";
    document.getElementById("terminal_configuration_popover_content")?.replaceChildren(popover_element);

}

/*function updateLevelSelect()
{
    let level_select_container_element = document.getElementById("level_select_container");
    //Clear out previous:
    level_select_container_element?.replaceChildren();

    let select_element = document.createElement("select");
    level_select_container_element?.appendChild(select_element);

    let level_names = [];

    if (__viewer_state.terminal_collection.type === "MDXBLA")
    {
        let terminals:MDXBLATerminals = <MDXBLATerminals>__viewer_state.terminal_collection.storage;

        for (let [level_name, _] of terminals.levels_xml)
        {
            //let level_name = level_xml.querySelector("LEVEL")?.getAttribute("name");
            level_names.push(level_name);
        }
    }

    for (let level_index = 0; level_index < level_names.length; level_index += 1)
    {
        let level_name = level_names[level_index];
        let option_element = document.createElement("option");
        select_element.appendChild(option_element);
        option_element.textContent = "#" + (level_index + 1) + " " + level_name;
        option_element.value = level_name;
    }

    select_element.value = __viewer_state.level;
    select_element.addEventListener("change", levelSelectChanged);
}

function updateLanguageSelect()
{
    let language_select_container_element = document.getElementById("language_select_container");
    //Clear out previous:
    language_select_container_element?.replaceChildren();

    let select_element = document.createElement("select");
    language_select_container_element?.appendChild(select_element);

    if (__viewer_state.terminal_collection.type === "MDXBLA")
    {
        //console.log("Languages: " + printableForm(__viewer_state.scenario_data["languages"]));
        for (let [language_key, _] of Object.entries(__viewer_state.scenario_data["languages"]))
        {
            //let native_name = value["language native name"];
            //console.log(language_key);

            let option_element = document.createElement("option");
            select_element.appendChild(option_element);
            option_element.textContent = language_key;
            option_element.value = language_key;
        }
    }
    select_element.value = __viewer_state.terminal_collection.language;
    select_element.addEventListener("change", languageSelectChanged);
}*/

function getTerminalInfoId(terminal_id: number, is_targeting_element:boolean = false)
{
    return "terminal_info_" + String(terminal_id) + (is_targeting_element ? "_targeting" : "");
}

function getTerminalSectionInfoId(terminal_id:number, section_id:number, is_targeting_element:boolean = false)
{
    return "terminal_info_" + String(terminal_id) + "_section_" + String(section_id) + (is_targeting_element ? "_targeting" : "");
}



class TerminalParseState
{
    bold_state:boolean = false;
    italic_state:boolean = false;
    underline_state: boolean = false;
    color_index: number = 0;

    terminal_index: number = -1;
    section_index: number = -1;
    screen_index: number = -1;

    ignore_next_blank_line: boolean = false; //M1 seems to ignore the blank newlines after # directives?

    //section_type: TerminalSectionType = TerminalSectionType.UNKNOWN;
    //picture_id: string = "";
    //checkpoint_id: number = -1;
    //screen_layout_method: TerminalScreenLayoutMethod = TerminalScreenLayoutMethod.UNKNOWN;
}

function outputCodesToAchieveParseState(parse_state: TerminalParseState)
{
    let result: string = "";
    if (parse_state.bold_state)
        result += "$B";
    if (parse_state.italic_state)
        result += "$I";
    if (parse_state.underline_state)
        result += "$U";
    result += "$C" + parse_state.color_index;
    return result;
}

function stripControlCodes(string: string)
{
    let out = "";
    for (let i = 0; i < string.length; i += 1)
    {
        let c = string[i];
        if (c !== "$" || i + 1 >= string.length)
        {
            out += c;
            continue;
        }
        let c2 = string[i + 1].toLowerCase();
        if (c2 === 'b' || c2 === 'i' || c2 === 'u')
        {
            i += 1;
            continue;
        }
        if (c2 === 'c')
        {
            i += 2;
            continue;
        }
        out += c;
    }
    return out;
}

/*let __search_params_mapping =
{
    "scenario": "s",
    "version": "v",
    "language": "a",
    "level":"l",
    "terminal": "t",
    "section": "c"
}*/

function mapSearchParamater(full_name: string)
{
    //return __search_params_mapping[full_name]
    return full_name; //disable this, I think human-readable is better
}

function makeURLForSearchParams(scenario:string, version:string, language:string, level_index:string, terminal_index:number, section:number)
{
    let page_url = new URL(window.location.href);
    function deleteIf(parameter: string)
    {
        if (page_url.searchParams.has(parameter))
        {
            page_url.searchParams.delete(parameter);
        }
    }
    //clear out garbage keys:
    for (let key of [...page_url.searchParams.keys()])
    {
        if (key !== "scenario" && key !== "version" && key !== "language" && key !== "level" && key !== "terminal" && key !== "section")
            page_url.searchParams.delete(key);
    }

    page_url.searchParams.set(mapSearchParamater("scenario"), scenario);

    if (version.length > 0 && __scenarios_info.get(__viewer_state.terminal_collection.name).versions.size > 1)
    {
        page_url.searchParams.set(mapSearchParamater("version"), version);
    }
    else
    {
        deleteIf(mapSearchParamater("version"));
    }

    if (language !== "English")
    {
        page_url.searchParams.set(mapSearchParamater("language"), language);
    }
    else
    {
        deleteIf(mapSearchParamater("language"));
    }
    if (level_index !== "")
    {
        page_url.searchParams.set(mapSearchParamater("level"), String(level_index));
    }
    else
    {
        deleteIf(mapSearchParamater("level"));
    }
    if (terminal_index !== -1)
    {
        page_url.searchParams.set(mapSearchParamater("terminal"), String(terminal_index));
    }
    else
    {
        deleteIf(mapSearchParamater("terminal"));
    }
    if (section > 0)
    {
        page_url.searchParams.set(mapSearchParamater("section"), String(section));
    }
    else
    {
        deleteIf(mapSearchParamater("section"));
    }
    
    return page_url;
}

function updatePageURLToSearchParams(scenario: string, version:string, language: string, level_index: string, terminal_index: number, section: number)
{
    let page_url = makeURLForSearchParams(scenario, version, language, level_index, terminal_index, section);
    window.history.replaceState({}, "", page_url);
}


function replaceTerminalPercentageFormatting(line: string)
{
    if (line.includes("%"))
    {
        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1 && line.includes("%r"))
        {
            //checked both the J and F binaries, they don't translate this:
            line = line.replaceAll("%r", "The colony has been wiped out. Phhht! Just like that.");
        }
        //HMmdY
        if (line.includes("%H"))
        {
            let value = Math.floor(__viewer_state.time_simulation / 60) % 60;
            line = line.replaceAll("%H", leftPad(String(value), 2, "0"));
        }
        if (line.includes("%M"))
        {
            let value = __viewer_state.time_simulation % 60;
            line = line.replaceAll("%M", leftPad(String(value), 2, "0"));
        }
        let format_m = 5;
        let format_d = 10;
        let format_Y = 2337;
        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            format_m = 8;
            format_d = 24;
            format_Y = 2337;
        }
        if (line.includes("%m"))
        {
            line = line.replaceAll("%m", leftPad(String(format_m), 2, "0"));
        }
        if (line.includes("%d"))
        {
            line = line.replaceAll("%d", leftPad(String(format_d), 2, "0"));
        }
        if (line.includes("%Y"))
        {
            line = line.replaceAll("%Y", leftPad(String(format_Y), 4, "0"));
        }
    }
    return line;
}

function calculateTerminalLineFormatting(lines:string[], parse_state:TerminalParseState = new TerminalParseState())
{
    //Parse terminal string into colors/bold/italics/etc:
    //B: bold on
    //b: bold off
    //I: italic on
    //i: italic off
    //U: underline on
    //u: underline off
    //C: color switch, followed by 0-7

    //Note how this works: flags that set things on/off. So we're going to do this with a series of spans. When the state changes, we use a new span. No nesting, because this is potentially a valid construction in Marathon:
    //$B$U$IBold, Underlined,Italic$uNow Bold, Italic$bNow Italic$iNow nothing.
    //But that wouldn't work with nested spans.

    let line_spans:string[][] = [];
    //let line_span_classes:string[][][] = [];
    let line_span_classes = [];
    let line_span_color_indices: number[][] = [];


    // for (let line of lines)
    for (let line_i = 0; line_i < lines.length; line_i += 1)
    {
        let line = lines[line_i];
        line = line.replaceAll("\t", " "); //tabs seem to be interpreted as spaces. see: electric sheep one

        line = replaceTerminalPercentageFormatting(line);
        if (line.includes("{tick}"))
        {
            //let seconds_since_start: number = Math.round(performance.now() / 1000);
            let seconds_since_start = __viewer_state.time_simulation;
            let tick_number = seconds_since_start % 10000;
            let tick_string = leftPad(String(tick_number), 4, "0");
            line = line.replaceAll("{tick}", tick_string);
        }
        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            //Some M1 terminals don't terminate their bold and italics.
            //(M1 terminals are kinda jank)
            parse_state.bold_state = false;
            parse_state.italic_state = false;
            parse_state.underline_state = false;
            parse_state.color_index = 0;
        }
        let spans = [];
        let span_classes = [];
        let span_color_indices = [];
        let last_span_text = "";

        let finalizeSpan = function()
        {
            if (last_span_text.length === 0) return;
            //FIXME test against &amp; and such, in the Japanese version:
            //if (/&[a-z]+;/.test(span_text))
            spans.push(last_span_text);
            let all_classes = [];
            if (parse_state.bold_state)
                all_classes.push("t_b");
            if (parse_state.italic_state)
                all_classes.push("t_i");
            if (parse_state.underline_state)
                all_classes.push("t_u");
            all_classes.push("t_c" + String(parse_state.color_index));
            span_classes.push(all_classes);
            span_color_indices.push(parse_state.color_index);
            last_span_text = "";
        }
        for (let i = 0; i < line.length; i += 1)
        {
            let c = line[i];
            if (c === "$" || c === "\r" || c === "\n")
            {
                finalizeSpan();
            }
            if (c === "$")
            {
                i += 1;
                //Parse next:
                let nc = line[i];
                if (nc === 'B')
                {
                    parse_state.bold_state = true;
                }
                else if (nc === 'b')
                {
                    parse_state.bold_state = false;
                }
                else if (nc === 'I')
                {
                    parse_state.italic_state = true;
                }
                else if (nc === 'i')
                {
                    parse_state.italic_state = false;
                }
                else if (nc === 'U')
                {
                    parse_state.underline_state = true;
                }
                else if (nc === 'u')
                {
                    parse_state.underline_state = false;
                }
                else if (nc === 'C')
                {
                    i += 1;
                    let ncc = line[i];
                    let c_i = parseInt(ncc);
                    if (c_i >= 0 && c_i <= 7)
                    {
                        parse_state.color_index = c_i;
                    }
                    else
                    {
                        //wasn't valid, treat as $
                        i -= 2;
                        last_span_text += "$";
                    }
                }
                else
                {
                    //wasn't a command, treat as $
                    last_span_text += "$";
                    i -= 1;
                }
            }
            else if (c === "\r" || c === "\n")
            {
                //Push line so far:
                finalizeSpan();
                line_spans.push(spans);
                line_span_classes.push(span_classes);
                line_span_color_indices.push(span_color_indices);

                spans = [];
                span_classes = [];
                span_color_indices = [];
                //line_spans.push([]);
                //span_classes.push([]);
                //line_span_color_indices.push([]);
                //spans.push("");
                //span_classes.push([]);
            }
            else
            {
                last_span_text += c;
            }
            lines[line_i] = line;
        }
        finalizeSpan();
        line_spans.push(spans);
        line_span_classes.push(span_classes);
        line_span_color_indices.push(span_color_indices);
    }

    return {lines_spans:line_spans,lines_spans_classes:line_span_classes, lines_spans_color_indices:line_span_color_indices};
}

function constructTerminalScreenSVG(screen:TerminalScreen)
{
    //This is currently abandoned pending proper word-wrapping code, which has a bunch of edge cases (different languages)
    //(I only wrote this to get around the font size limit, which in retrospect, isn't something I really need to do)
    //update: we now have proper word-wrapping code (for classic) but eh HTML is working well
    let svg_namespace = "http://www.w3.org/2000/svg";

    let svg = document.createElementNS(svg_namespace, "svg");
    svg.setAttribute("width", "640")
    svg.setAttribute("height", "320")
    //svg.setAttribute("width", "100%");
    svg.setAttribute("viewBox", "0 0 640 320");

    let defs:Element = svg.querySelector("defs");
    if (!defs)
    {
        defs = document.createElementNS(svg_namespace, "defs");
        svg.prepend(defs);
    }

    let font_size = 12;

    let defs_style = document.createElementNS(svg_namespace, "style");
    defs_style.textContent = "text { font-family:Courier, monospace; font-size: " + String(font_size) + "px; } image { image-rendering: pixelated; }";
    defs.appendChild(defs_style);

    let image = document.createElementNS(svg_namespace, "image");
    image.setAttributeNS(null, "href", screen.image_url.pathname);
    image.setAttribute("x", String(9));
    image.setAttribute("y", String(20));
    svg.appendChild(image);

    let text_x = 324;
    let text_y = 20;


    let {lines_spans, lines_spans_classes, lines_spans_color_indices} = calculateTerminalLineFormatting(screen.lines);
    for (let line_i = 0; line_i < lines_spans.length; line_i += 1)
    {
        let spans = lines_spans[line_i];
        let spans_classes = lines_spans_classes[line_i];
        let spans_color_indices = lines_spans_color_indices[line_i];
        //console.log("spans = " + printableForm(spans) + " spans_classes = " + printableForm(spans_classes));
        let text_element = document.createElementNS(svg_namespace, "text");
        //if (spans.length === 0)
            //text_element.innerHTML = "&nbsp;";
        text_element.setAttribute("x", String(text_x));
        text_element.setAttribute("y", String(text_y));

        svg.appendChild(text_element);
        for (let span_i = 0; span_i < spans.length; span_i += 1)
        {
            let span = document.createElementNS(svg_namespace, "tspan");
            let span_text = spans[span_i];
            //if (/&[a-z]+;/.test(span_text))
            //    span.innerHTML = span_text;
            //else
            for (let c of spans_classes[span_i])
            {
                span.classList.add(c);
            }
            //span.setAttribute("fill", lookupTerminalTextColor(spans_color_indices[span_i]));
            text_element.appendChild(span);
            span.textContent = span_text;
        }
        text_y += font_size;
    }


    /*let y = 12;
    for (let font_size = 1; font_size <= 16; font_size += 1)
    {
        let text = document.createElementNS(svg_namespace, "text");
        text.setAttribute("x", String(324));
        text.setAttribute("y", String(y));
        //text.setAttribute("width", String(316));
        text.setAttribute("fill", lookupTerminalTextColor(0));
        text.setAttribute("style", "inline-size:316px;white-space:normal;font-family:Courier, monospace;font-size:" + String(font_size) + "px");
        //text.style.fontFamily = "Courier, monospace";
        //text.style.fontSize = "12px";
        //text.style.inlineSize = "316px";
        //text.style.whiteSpace = "normal";

        text.textContent = "Hello, this is Durandal. You're a dumbass and I am a super genius. I just fucked up hardcore and I need you to bail me out with guns. Toodles."; //I dunno why people bother reading Marathon's story, this is the only thing it ever says
        svg.appendChild(text);

        y += font_size;
    }*/
    return svg;
}

function rasterTextForClassicFormatting(lines:string[])
{
    let text_container_element = document.createElement("div");
    let { lines_spans, lines_spans_classes, lines_spans_color_indices } = calculateTerminalLineFormatting(lines);
    if (false)
    {
        console.log("lines = " + printableForm(lines));
        console.log("lines_spans = " + printableForm(lines_spans));
        //console.log("lines_spans_classes = " + printableForm(lines_spans_classes));
        //console.log("lines_spans_color_indices = " + printableForm(lines_spans_color_indices));
    }
    for (let line_i = 0; line_i < lines_spans.length; line_i += 1)
    {
        let spans = lines_spans[line_i];
        let spans_classes = lines_spans_classes[line_i];
        //console.log("spans = " + printableForm(spans) + " spans_classes = " + printableForm(spans_classes));
        let text_element = document.createElement("div");
        text_container_element.appendChild(text_element);
        if (spans.length === 0)
            text_element.innerHTML = "&nbsp;";
        for (let span_i = 0; span_i < spans.length; span_i += 1)
        {
            let span = document.createElement("span");
            let span_text = spans[span_i];
            let was_newline:boolean = false;
            if (span_text === "")
            {
                //newline:
                text_element = document.createElement("div");
                text_container_element.appendChild(text_element);
                was_newline = true;
            }
            //if (/&[a-z]+;/.test(span_text))
            //    span.innerHTML = span_text;
            //else
            if (TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
            {
                if (!(/&[a-z]+;/.test(span_text)))
                {
                    //Escape string:
                    span_text = escapeHTMLEntities(span_text);
                }
                span_text = span_text.replaceAll(" ", "&nbsp;"); //prevent browsers from eating double spaces after a period
            }
            //console.log("span_text = \"" + span_text + "\"");
            if (span_text.length === 0 && was_newline && span_i + 1 < spans.length && spans[span_i + 1].length === 0)// && spans.length === 1)
            {
                //Force empty line to have a space, if there's a newline immediately after:
                span.innerHTML = "&nbsp;";
            }
            else if (/&[a-z]+;/.test(span_text)) //test against things like &amp; and &lt; because some translations use it instead of raw <>. FIXME does XBLA's terminal raster engine support those correctly...?
            {
                span.innerHTML = span_text;
            }
            else
            {
                span.textContent = span_text;
            }
            for (let c of spans_classes[span_i])
            {
                span.classList.add(c);
            }
            text_element.appendChild(span);
        }
    }
    return text_container_element;
}

function rasterTextForClassicFormattingSingular(line:string)
{
    let lines:string[] = [];
    lines.push(line);
    return rasterTextForClassicFormatting(lines);
}

function constructTerminalScreenHTML(screen:TerminalScreen)
{
    let screen_element:HTMLElement = document.createElement("div");
    screen_element.classList.add("terminal_screen");
    screen_element.classList.add("terminal_text");

    screen_element.classList.add("terminal-mobile-layout-changes-enabled");
    if ("terminal background image" in __viewer_state.scenario_data)
    {
        //this is bad duplicated code, move it somewhere else?
        let media_base_url = new URL(getCurrentBaseURL()); //__scenarios_base_urls.get(__viewer_state.terminal_collection.name));
        if ("media path" in __viewer_state.scenario_data)
        {
            media_base_url.pathname += __viewer_state.scenario_data["media path"];
        }

        let image_url = constructTerminalImageURL(media_base_url, __viewer_state.scenario_data["terminal background image"]);
        // console.log("url = \"" + image_url.pathname + "\"");
        screen_element.style.backgroundImage = "url(\"" + image_url.pathname + "\")";
        screen_element.style.backgroundSize = "cover";
        screen_element.style.backgroundPosition = "center";
        let image_dimensions = getTerminalImageDimensions(image_url);
        if (image_dimensions[0] > 0 && image_dimensions[1] > 0)
        {
            screen_element.style.width = String(image_dimensions[0]) + "px";
            screen_element.style.height = String(image_dimensions[1]) + "px";
        }
        screen_element.classList.remove("terminal-mobile-layout-changes-enabled");
    }

    if (!("disable terminal headers" in __viewer_state.scenario_data))
    {
        let top_element = document.createElement("div");
        top_element.classList.add("terminal_screen_top_bottom");
        screen_element.appendChild(top_element);
        //let top_left_text = document.createElement("div");

        //console.log("screen.header_right_text = " + screen.header_right_text);
        let left_element = document.createElement("div");
        left_element.textContent = replaceTerminalPercentageFormatting(screen.margin_text.header_left_text);
        left_element.classList.add("terminal_screen_margin_left");
        let right_element = document.createElement("div");
        right_element.textContent = replaceTerminalPercentageFormatting(screen.margin_text.header_right_text);
        right_element.classList.add("terminal_screen_margin_right");
        top_element.appendChild(left_element);
        top_element.appendChild(right_element);

        /*top_left_text.textContent = screen.margin_text.header_left_text;
        top_element.appendChild(top_left_text);

        let top_right_text = document.createElement("div");
        top_right_text.textContent = screen.header_right_text; //constant for XBLA?
        top_element.appendChild(top_right_text);*/
    }

    let screen_content_element:HTMLElement = document.createElement("div");
    screen_content_element.classList.add("terminal_screen_content_container");
    screen_element.appendChild(screen_content_element);

    if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW)
    {
        screen_content_element.classList.add("terminal_content_logon_logoff");
    }
    else if (screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT)
    {
        //SCREEN appears to have 324 pixels total for the left image
        //For M2's opening terminal:
        //9 pixels margin to the left of it
        //8 pixels margin to the right
        //307 pixels width

        //For infinity's opening terminal:
        //9 pixels margin left
        //306 pixels width
        //9 pixels margin right
        screen_content_element.classList.add("terminal_content_screen");
    }
    if (screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT || screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT)
    {
        screen_content_element.classList.add("terminal-screen-image-text-side-by-side"); //for info purpsoses
    }
    if (screen.screen_layout_method === TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT)
    {
        screen_content_element.classList.add("terminal-screen-checkpoint-text-side-by-side"); //for info purpsoses
    }

    let screen_has_image = screen.image_url.pathname.length > 2 && screen.image_url.pathname !== "blank"; //screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_CENTER || screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT || screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT;

    if (screen.screen_layout_method == TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT)
    {
        screen_content_element.classList.add("terminal_content_screen");

    }
    /*if (screen.screen_layout_method == TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT)
    {
        //Inner display area is 223 x 227px.
        //0 px margin left
        //5 px from bottom of header to top of checkpoint
        //5 px from bottom of checkpoint to top of bottom header
        //Possibly 4 px from right of checkpoint to left of right text?
        let checkpoint_element_container = document.createElement("div");
        screen_content_element.appendChild(checkpoint_element_container);
        checkpoint_element_container.style.minWidth = "223px";
        checkpoint_element_container.style.height = "227px";
        //checkpoint_element_container.style.backgroundColor = lookupTerminalTextColor(0);
        checkpoint_element_container.style.marginRight = "5px";
        //checkpoint_element_container.textContent = "&nbsp;";
        checkpoint_element_container.style.width = "px";
        //screen.image_url

    }*/

    let image_element_container = undefined;
    if (screen_has_image)
    {
        //Contain image inside a container, so it doesn't grow and take up the entire space:
        image_element_container = document.createElement("div");
        image_element_container.classList.add("terminal_screen_content_child");
        if (screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT)
        {
            image_element_container.classList.add("terminal-screen-content-child-image");
        }
        if (screen.screen_layout_method == TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT)
        {
            image_element_container.classList.add("terminal-checkpoint");
            if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
            {
                image_element_container.style.minWidth = "223px";
                image_element_container.style.height = "227px";
            }
            else
            {
                image_element_container.style.minWidth = "307px";
                image_element_container.style.height = "266px";
            }
            image_element_container.style.marginRight = "5px";
        }
        if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW)
        {
            image_element_container.classList.add("terminal-screen-content-child-image-logon-logoff");
            //image_element_container.style.alignSelf = "center";
        }


        if (screen.image_url.hostname.length > 0)
        {
            let image_element = document.createElement("img");
            image_element.src = String(screen.image_url);
            let image_dimensions = updateTerminalImageDimensions(image_element, screen.image_url, true);

            //let max_image_dimensions = [268, 267];
            //let max_image_dimensions = [308, 267];
            let max_image_dimensions = [640, 320];

            // console.log("screen.lines = " + printableForm(screen.lines));
            if ((screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT || screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT) && screen.lines.length > 0)
            {
                //ASSUMPTION: 307 is the maximum. I do not know what it actually is.
                max_image_dimensions = [307, 266];
            }
            if ("max image dimensions for terminals" in __viewer_state.scenario_data)
            {
                max_image_dimensions = __viewer_state.scenario_data["max image dimensions for terminals"];
            }
            if (image_dimensions[0] > max_image_dimensions[0] || image_dimensions[1] > max_image_dimensions[1])
            {
                // console.log("too big, image_dimensions = [" + printableForm(image_dimensions) + "], max_image_dimensions = [" + printableForm(max_image_dimensions) + "]");
                //Scale it ourselves.
                let aspect_ratio = image_dimensions[0] / image_dimensions[1];

                let scale_factor = Math.min(max_image_dimensions[0] / image_dimensions[0], max_image_dimensions[1] / image_dimensions[1]);

                let new_dimensions = [image_dimensions[0] * scale_factor, image_dimensions[1] * scale_factor];
                //FIXME what is the rule here?
                if ("scale images without regard to aspect ratio" in __viewer_state.scenario_data)
                {
                    new_dimensions[0] = max_image_dimensions[0];
                    new_dimensions[1] = max_image_dimensions[1];
                }

                image_element.style.width = String(new_dimensions[0]) + "px";
                image_element.style.height = String(new_dimensions[1]) + "px";

                // image_element.style.maxWidth = String(max_image_dimensions[0]) + "px";
                // image_element.style.maxHeight = String(max_image_dimensions[1]) + "px";
                // image_element.style.aspectRatio = String(image_dimensions[0] / image_dimensions[1]);
                /*image_element.style.objectFit = "contain";*/
                //image_element.style.height = "auto";
            }
            //image_element.style.scale = "2.0";
            //image_element.style.alignItems = "center";
            image_element.style.zoom = String(__screen_scaling);
            image_element_container.appendChild(image_element);
        }
    }
    if (image_element_container && screen.screen_layout_method !== TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT)
        screen_content_element.appendChild(image_element_container);
    let screen_text_element_holder = document.createElement("div");
    if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW)
       screen_text_element_holder.style.textAlign = "center";
    screen_content_element.appendChild(screen_text_element_holder);
    let screen_text_element = document.createElement("div");
    if ((screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW) && __viewer_state.terminal_collection.type == TerminalCollectionType.M1)
    {
        let logon_text_element = rasterTextForClassicFormattingSingular("$B" + lookupDefaultSettingCombinePyramid("STR#", "135")[1 - 1]); //STR# 135, index 1
        logon_text_element.style.marginTop = "19px";
        logon_text_element.style.fontSize = "15px"; //approximation
        screen_text_element_holder.appendChild(logon_text_element);
        //screen_content_element.appendChild(logon_text_element);

        //screen_text_element.style.paddingTop = "calc(var(--screen-scaling) * 3px)";
    }
    if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW || screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW)
    {
        screen_text_element_holder.classList.add("terminal-screen-content-child-text-logon-logoff");
    }

    screen_text_element.classList.add("terminal_screen_content_child");
    screen_text_element.classList.add("terminal-screen-content-child-text");
    if (screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT)
    {
    }
    else if (screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_CENTER)
    {
        //FIXME support this
        console.log("fix this, support screen image center")
    }
    else if (screen.screen_layout_method === TerminalScreenLayoutMethod.INFORMATION_TEXT || screen.screen_layout_method === TerminalScreenLayoutMethod.BRIEFING_TEXT)
    {
        //FIXME we don't know if this is correct:
        screen_content_element.classList.add("terminal_screen_content_container_information");
    }
    else if (screen.screen_layout_method == TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT)
    {
        //screen_content_element
    }
    screen_text_element_holder.appendChild(screen_text_element);
    if (image_element_container && screen.screen_layout_method === TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT)
    {
        screen_content_element.appendChild(image_element_container);
    }
    //screen_content_element.appendChild(screen_text_element);

    /*let screen_text_secondary_container = document.createElement("div");
    screen_text_secondary_container.style.transformOrigin = "top left";
    screen_text_element.appendChild(screen_text_secondary_container);*/

    //Raster text:



    screen_text_element.appendChild(rasterTextForClassicFormatting(screen.lines));

    let total_characters_added = 0;
    for (let line of screen.lines)
    {
        total_characters_added += line.length;
    }
    let seconds_change = Math.floor(total_characters_added / 21); //very rough approximation. 21 = 3 * 7
    if (__viewer_state.terminal_collection.type !== TerminalCollectionType.M1) //time is frozen in M1 terminals
    {
        //Advance the ticks that might happen when reading a terminal:
        seconds_change += 1; //assume one second at least for logon/logoff
        //console.log(String(total_characters_added) + " characters found, " + String(tick_change) + " ticks increased");
        __viewer_state.time_simulation += seconds_change;
    }

    if (!("disable terminal headers" in __viewer_state.scenario_data))
    {
        let bottom_element = document.createElement("div");
        bottom_element.classList.add("terminal_screen_top_bottom");
        screen_element.appendChild(bottom_element);
        let left_element = document.createElement("div");
        left_element.textContent = replaceTerminalPercentageFormatting(screen.margin_text.footer_left_text);
        bottom_element.appendChild(left_element);
        left_element.classList.add("terminal_screen_margin_left");
        let right_element = document.createElement("div");
        right_element.textContent = replaceTerminalPercentageFormatting(screen.margin_text.footer_right_text);
        bottom_element.appendChild(right_element);
        right_element.classList.add("terminal_screen_margin_right");
    }

    /*let bottom_left_text = document.createElement("div");
    bottom_left_text.textContent = screen.margin_text.footer_left_text;
    bottom_element.appendChild(bottom_left_text);
    let bottom_right_text = document.createElement("div");
    bottom_right_text.textContent = screen.footer_right_text;
    bottom_element.appendChild(bottom_right_text);*/



    return screen_element;
}

function constructLevelHTML(level: Level, base_element:HTMLElement)
{
    let output_section_identifiers: boolean = false;
    if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
    {
        output_section_identifiers = true;
    }
    else
    {
        for (let terminal of level.terminals)
        {
            if (terminal.sections.length > 1)
            {
                output_section_identifiers = true;
                break;
            }
        }
    }

    for (let terminal of level.terminals)
    {
        let section_is_first = true;
        for (let section of terminal.sections)
        {
            let section_is_link_type:boolean = terminal.sections.length > 1;
            if (section_is_first && !("omit terminal header" in __viewer_state.scenario_data))
            {
                let element_type = "div";
                if (!section_is_link_type)
                {
                    element_type = "a";
                }
                let info_element:HTMLElement = document.createElement(element_type);
                info_element.classList.add("terminal-info");
                info_element.textContent = "Terminal " + terminal.id;
                if (!section_is_link_type && info_element instanceof HTMLAnchorElement)
                {
                    let page_url = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, level.level_id, terminal.id, 0);
                    info_element.href = page_url.href;
                    info_element.addEventListener("click", function (e) { scrollToTerminal(terminal.id, 0); e.preventDefault(); });
                }
                info_element.id = getTerminalInfoId(terminal.id, false);

                {
                    //need a targeting element because getting the original position of sticky headers is difficult:
                    let info_targeting_element = document.createElement("div");
                    info_targeting_element.id = getTerminalInfoId(terminal.id, true);
                    base_element.appendChild(info_targeting_element);
                }

                /*info_element.classList.add("terminal-subheader");*/
                base_element.appendChild(info_element);
                section_is_first = false;
            }


            let info_element_subtitle = "";
            if (terminal.sections.length > 1 || (__viewer_state.terminal_collection.type === TerminalCollectionType.M1 && section.section_type !== TerminalSectionType.UNKNOWN))
            {
                info_element_subtitle = TerminalSectionTypeToString(section.section_type);
            }

            if (output_section_identifiers)
            {
                let element_type = "div";
                if (section_is_link_type)
                {
                    element_type = "a";
                }
                let subtitle_element = document.createElement(element_type);
                subtitle_element.classList.add("terminal-info-subtitle");
                if (info_element_subtitle.length > 0)
                    subtitle_element.textContent = info_element_subtitle;
                else
                    subtitle_element.innerHTML = "&nbsp;";
                if (section_is_link_type && subtitle_element instanceof HTMLAnchorElement)
                {
                    let page_url = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, level.level_id, terminal.id, section.section_type);
                    subtitle_element.id = getTerminalSectionInfoId(terminal.id, section.section_type, false);
                    {
                        //need a targeting element because getting the original position of sticky headers is difficult:
                        let subtitle_targeting_element = document.createElement("div");
                        subtitle_targeting_element.id = getTerminalSectionInfoId(terminal.id, section.section_type, true);
                        base_element.appendChild(subtitle_targeting_element);
                    }
                    subtitle_element.href = page_url.href;
                    subtitle_element.addEventListener("click", function (e) { scrollToTerminal(terminal.id, section.section_type); e.preventDefault(); });
                }
                base_element.appendChild(subtitle_element);
            }

            for (let screen of section.screens)
            {
                if (__setting_raster_using_svg)
                {
                    let svg_element = constructTerminalScreenSVG(screen);
                    base_element.appendChild(svg_element);
                }
                if (true)
                {
                    let html_element = constructTerminalScreenHTML(screen);
                    base_element.appendChild(html_element);
                }
            }

            //console.log("section.teleport_destination = " + String(section.teleport_destination));
            if (section.teleport_type !== TerminalSectionTeleportType.UNKNOWN)
            {
                let teleport_destination_description: string = String(section.teleport_destination);
                let make_teleport_clickable = false;
                if (section.teleport_type === TerminalSectionTeleportType.LEVEL)
                {
                    if (section.teleport_destination === 100 && __viewer_state.terminal_collection.type === TerminalCollectionType.M1)
                    {
                        section.teleport_destination = 256; //hack
                    }
                    if (section.teleport_destination === 256)
                    {
                        teleport_destination_description = "End Screen";
                        make_teleport_clickable = true;
                    }
                    else if (__viewer_state.terminal_collection.level_names.has(section.teleport_destination))
                    {
                        teleport_destination_description = /*"Level " + String(section.teleport_destination + 1) + ": " +*/ __viewer_state.terminal_collection.level_names.get(section.teleport_destination);
                        if (__viewer_state.terminal_collection.levels_with_pages.has(section.teleport_destination))
                        {
                            make_teleport_clickable = true;
                        }
                    }
                    else
                    {
                        teleport_destination_description = "Level " + String(section.teleport_destination + 1);
                    }
                }
                else if (section.teleport_type === TerminalSectionTeleportType.POLYGON)
                {
                    teleport_destination_description = "Polygon " + String(section.teleport_destination);
                }
                let teleport_element = document.createElement("div");
                teleport_element.textContent = "Teleport to: " + teleport_destination_description;
                teleport_element.classList.add("t_c0");
                if (section.teleport_type === TerminalSectionTeleportType.LEVEL && make_teleport_clickable)
                {
                    teleport_element.style.textDecoration = "underline";
                    teleport_element.style.cursor = "pointer";
                    //FIXME this scroll to doesn't work in mobile mode
                    teleport_element.addEventListener("click", function () { loadLevel(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, section.teleport_destination, 0); });
                }
                base_element.appendChild(teleport_element);
            }
        }
        __viewer_state.time_simulation += randomRangei(30, 240); //assume a few minutes between terminals
        base_element.appendChild(document.createElement("br"));
    }
}


function PIDDisplayScripts(container: HTMLElement)
{
    for (let script of __viewer_state.terminal_collection.storage.scripts)
    {
        let header = document.createElement("H2");
        header.textContent = "Script #" + String(script.id) + ((script.name.length > 0) ? (" (" + script.name + ")") : "");
        container.appendChild(header);
        let base_info = document.createElement("div");
        base_info.textContent = "Corpse type: " + script.corpse_type;
        container.appendChild(base_info);


        //Debug text:
        let debug_info = document.createElement("div");
        //debug_info.textContent = printableForm(instruction);
        container.appendChild(debug_info);
        debug_info.style.display = "grid";
        debug_info.style.fontSize = "1.0em";
        debug_info.style.gridTemplateColumns = "1ch 12ch 1fr";
        //debug_info.style.justifyContent = "space-between";
        debug_info.style.gap = "4ch";
        let instructions_to_skip = new Map<Number, boolean>();
        //for (let [position, instruction] of script.instructions)
        for (let instruction of script.instructions)
        {
            let color = "";
            if (instructions_to_skip.has(instruction.position))
            {
                color = "#999999";
            }
            let position_element = document.createElement("div");
            position_element.textContent = String(instruction.position);
            position_element.style.color = color;
            debug_info.appendChild(position_element);
            
            let type_element = document.createElement("div");
            type_element.textContent = PIDInstruction.InstructionType[instruction.type];
            type_element.style.color = color;
            let assume_jump_type_instruction = false;
            if (instruction.type === PIDInstruction.InstructionType.TEST_VARIABLE && instruction.operand.mask === 0 && instruction.operand.value === 0)
            {
                type_element.textContent = "JUMP";
                assume_jump_type_instruction = true;
            }
            debug_info.appendChild(type_element);
            
            let property_container = document.createElement("div");
            property_container.style.marginLeft = "4ch";
            property_container.style.color = color;
            debug_info.appendChild(property_container);
            for (let key of Object.keys(instruction.operand))
            {
                let value = instruction.operand[key];
                if (key === "target_instruction")
                    key = "target";
                if (assume_jump_type_instruction && (key === "mask" || key === "value")) continue;
                if (key === "words")
                {
                    let output_array = [];
                    //for (let [target, words] of instruction.operand.words)
                    for (let target of [...instruction.operand.words.keys()].sort((a, b) => a - b))
                    {
                        let words = instruction.operand.words.get(target);
                        let bonus = "";
                        if (script.instructions_lookup.has(target))
                        {
                            let target_instruction_index = script.instructions_lookup.get(target);
                            let target_instruction = script.instructions[target_instruction_index];
                            if (target_instruction.type === PIDInstruction.InstructionType.SPEAK)
                            {
                                bonus = "<br>" + target_instruction.operand.comments.join("<br>") + "<br>";
                                instructions_to_skip.set(target_instruction.position, true);
                                if (target_instruction_index + 1 < script.instructions.length)
                                {
                                    let next_instruction = script.instructions[target_instruction_index + 1];
                                    if (next_instruction.type === PIDInstruction.InstructionType.TEST_VARIABLE && next_instruction.operand.mask === 0 && next_instruction.operand.value === 0)
                                    {
                                        instructions_to_skip.set(next_instruction.position, true);
                                    }
                                }

                            }
                        }
                        else
                        {
                            console.log("warning! destination instruction " + String(target) + " does not exist");
                        }
                        //.map(word => word.word)
                        output_array.push(words.join(", ") + " -> " + String(target) + bonus);
                    }
                    value = output_array;
                    /*let output_array = [];
                    for (let word of value)
                    {
                        output_array.push(word.word + " -> " + String(word.target_instruction));
                    }
                    value = output_array;*/
                }
                
                
                let value_string = printableForm(value);
                let newline_indention = "<br>";
                if (value instanceof Array)
                    value_string = newline_indention + value.join(newline_indention);
                let property_element = document.createElement("div");
                
                
                property_element.innerHTML = key + ": " + value_string;
                property_container.appendChild(property_element);
            }
        }
    }
}

function PIDDisplayStrings(container: HTMLElement, strings:string[])
{
    if (!strings) return;
    let holder = document.createElement("div");
    /*holder.style.display = "flex";
    holder.style.flexDirection = "column";
    holder.style.gap = "0.5em";*/
    holder.classList.add("generic-messages");
    //container.style.setProperty("--zebra-color", "color(display-p3 0.0 0.5625 0.75)");
    container.appendChild(holder);


    for (let string of strings)
    {
        if (string.length === 0) continue;
        let element = document.createElement("div");
        element.classList.add("generic-message");
        element.classList.add("generic-zebra");
        holder.appendChild(element);
        element.innerText = string;
    }
}

function makeHeader(container:HTMLElement, title: string)
{
    let header = document.createElement("H3");
    header.textContent = title;
    container.appendChild(header);
}

function PIDDisplayMessages(container: HTMLElement)
{
    makeHeader(container, "Deaths")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1003"]);
    makeHeader(container, "Endings")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1004"]);
    makeHeader(container, "Error messages")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1000"]);
    makeHeader(container, "Dialog boxes")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1002"]);
    makeHeader(container, "Console messages - encounters")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["2002"]);
    makeHeader(container, "Console messages - events")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["2005"]);
    makeHeader(container, "Application Error Messages")
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["128"]);
}

function PIDDisplayMiscellaneous(container: HTMLElement)
{
    let strings = __viewer_state.terminal_collection.storage.strings;
    //makeHeader(container, "REPLACEME")
    //PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["REPLACEME"]);
    makeHeader(container, "Monsters")
    if ("2001" in strings)
    {
        PIDDisplayStrings(container, strings["2001"]);
    }
    else
    {
        let found = lookupDefaultSetting("monster names");
        if (found)
            PIDDisplayStrings(container, found);
    }
    makeHeader(container, "Weapon names")
    if ("2006" in strings)
    {
        PIDDisplayStrings(container, strings["2006"]);
    }
    else
    {
        let found = lookupDefaultSetting("weapon names");
        if (found)
            PIDDisplayStrings(container, found);
    }
    makeHeader(container, "Weapon proficiencies")
    if ("2007" in strings)
    {
        PIDDisplayStrings(container, strings["2007"]);
    }
    else
    {
        let found = lookupDefaultSetting("weapon proficiencies");
        if (found)
            PIDDisplayStrings(container, found);
    }
}

function PIDDisplayItems(super_container: HTMLElement)
{
    let container = document.createElement("div");
    container.classList.add("generic-messages")
    //container.style.setProperty("--zebra-color", "hsl(0,0%,33%)");
    //container.style.setProperty("--zebra-color", "color(display-p3 0.0 0.5625 0.75)");
    super_container.appendChild(container);

    //descriptions: 1001
    //names: 2000
    let names = [];
    if ("2000" in __viewer_state.terminal_collection.storage.strings)
    {
        names = __viewer_state.terminal_collection.storage.strings["2000"];
    }
    else
    {
        names = lookupDefaultSetting("item names");
        if (!names)
            names = [];
    }
    let descriptions = __viewer_state.terminal_collection.storage.strings["1001"];
    for (let i = 0; i < descriptions.length; i += 1)
    {
        let name = ""
        if (names)
            name = names[i];
        let description = descriptions[i];
        description = description.replaceAll(/\r/g, "\n")

        if (name.length === 0 && description.length === 0) continue;
        if (name.length === 0)
            name = "[blank name]";

        let item_container = document.createElement("div");
        item_container.style.display = "flex";
        item_container.style.flexDirection = "row";
        item_container.classList.add("generic-zebra");
        container.appendChild(item_container);


        {
            let picture_id = -1;
            if (__viewer_state.terminal_collection.storage.item_name_index_to_picture_id.has(i))
            {
                picture_id = __viewer_state.terminal_collection.storage.item_name_index_to_picture_id.get(i);
            }

            let image_element;
            if (picture_id === -1)
            {
                image_element = document.createElement("div");
            }
            else
            {
                image_element = document.createElement("img");
            }
            if (picture_id !== -1)
            {
                let target_url = new URL(getCurrentBaseURL()); //__scenarios_base_urls.get(__viewer_state.terminal_collection.name));
                target_url.pathname += __viewer_state.scenario_data["media path"];
                target_url.pathname += "Items/"
                target_url.pathname += leftPad(String(picture_id), 3, "0");
                target_url.pathname += ".jxl";
                image_element.src = target_url.href;
                updateTerminalImageDimensions(image_element, target_url, false);
            }
            image_element.style.padding = "1em";
            image_element.style.width = "123px";
            image_element.style.flexShrink = 0;
            image_element.style.objectFit = "none";
            image_element.style.objectPosition = "center";
            //image_element.style.float = "left";
            item_container.appendChild(image_element);
        }

        let message_container = document.createElement("div");
        message_container.classList.add("generic-message");
        item_container.appendChild(message_container);



        let name_element = document.createElement("div");
        name_element.style.color = lookupTerminalTextColor(0);
        name_element.style.fontWeight = "bold";
        name_element.textContent = name;
        message_container.appendChild(name_element);

        let description_element = document.createElement("div");
        description_element.textContent = description;
        message_container.appendChild(description_element);
    }

}

function PIDDisplayDeaths(container: HTMLElement)
{
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1003"])
}

function PIDDisplayEndings(container: HTMLElement)
{
    PIDDisplayStrings(container, __viewer_state.terminal_collection.storage.strings["1004"]);

}

function PIDHandleConversation(starting_instruction_position:number, ending_instruction_position:number, script:PIDScript, container: HTMLElement, header_color:string)
{
        /*
        Dead people tend to have:
        -A greeting.
        -A second greeting.
        -A main listen block, in which they say something, then have words they respond to.
        -a "I don't understand" series of comments after the listen block

        -occasionally, they have things they will never say, because Bungie forgot to add the trigger phrase correctly. output those as well

        Some edge cases:
        -the guy that will not shut up about light unless you turn it off. treat this as two separate conversations
        -muller has semi-complicated scripting about the war. muller truly was a bastard; he even needs special edge-casing just for him
        */
        /*
        Some notes:
        #128:
        intro text works properly, so does secondary.
        #146:
        -a failed second greeting - it sets the variable for meeting during the second greeting, not the first. So it's never seen. Only "Hey man..." is seen.
        -m-16/rifle is incorectly wired and will never show message 186
        -Japanese translation keeps these bugs intact.

        Scripts that set variables properly for the intro conversation: 128, 131, 132, 135,
        Scripts that don't: 130, 146, 151, 152, 154
        */

    let separator = ", ";
    let colon = ":";
    if (__viewer_state.terminal_collection.language == "Japanese")
    {
        separator = " 、";
        colon = "：";
    }
    let instruction_reachable_from = new Map<number, number[]>();
    //Initialize:
    for (let instruction of script.instructions)
    {
        instruction_reachable_from.set(instruction.position, []);
    }

    //Graph gives array of where that instruction could possibly go from there, when executing.
    let instruction_graph = new Map<number, PIDInstruction.Instruction[]>();
    //Create graph:
    for (let i = 0; i < script.instructions.length; i += 1)
    {
        let instruction = script.instructions[i];
        let targets = [];
        if (i + 1 < script.instructions.length)
            targets.push(script.instructions[i + 1]);
        if (instruction.type === PIDInstruction.InstructionType.TEST_ENVIRONMENT)
        {
            let target_instruction_index = script.instructions_lookup.get(instruction.operand.target_instruction);
            targets.push(script.instructions[target_instruction_index]);
        }
        else if (instruction.type === PIDInstruction.InstructionType.TEST_VARIABLE)
        {
            let target_instruction_index = script.instructions_lookup.get(instruction.operand.target_instruction);
            if (instruction.operand.mask === 0 && instruction.operand.value === 0)
                targets = [];
            targets.push(script.instructions[target_instruction_index]);
        }
        else if (instruction.type === PIDInstruction.InstructionType.LISTEN)
        {
            for ([target_instruction, listen_words] of instruction.operand.words)
            {
                let target_instruction_index = script.instructions_lookup.get(target_instruction);
                targets.push(script.instructions[target_instruction_index]);
            }
        }
        for (let target_instruction of targets)
        {
            instruction_reachable_from.get(target_instruction.position)?.push(instruction.position);
        }
        //console.log("instruction " + instruction.position + ": " + printableForm(targets));
        instruction_graph.set(instruction.position, targets);
    }

    //Trace instruction graph:
    //Start at zero, trace:
    let instructions_reachable_from_start = new Map<number, boolean>();
    let instruction_stack: PIDInstruction.Instruction[] = [];
    let instructions_to_reach: PIDInstruction.Instruction[] = [];
    instructions_to_reach.push(script.instructions[0]);

    while (instructions_to_reach.length > 0)
    {
        let instruction = instructions_to_reach.pop();
        if (instructions_reachable_from_start.has(instruction.position)) continue;
        instructions_reachable_from_start.set(instruction.position, true);
        let reachable = instruction_graph.get(instruction?.position);
        for (let instruction_2 of reachable)
        {
            instructions_to_reach.push(instruction_2);
        }
    }


    //Unreachable instructions:
    for (let i = 0; i < script.instructions.length; i += 1)
    {
        let instruction = script.instructions[i];
        if (instructions_reachable_from_start.has(instruction.position)) continue;
        //console.log("Instruction " + String(instruction.position) + " unreachable: " + printableForm(instruction));
    }

    //Now, starting at starting_instruction_position:
    let starting_index = script.instructions_lookup.get(starting_instruction_position);
    let starting_instruction = script.instructions[starting_index];

    let first_greeting = [];
    let second_greeting = [];
    let first_greeting_description = "Greeting:";
    let second_greeting_description = "Returning greeting:";

    function advanceInstructionToNextOfType(instruction: PIDInstruction.Instruction, type:PIDInstruction.InstructionType)
    {
        let breakout = 100;
        while (instruction.type !== type && breakout > 0)
        {
            breakout -= 1;
            instruction = instruction_graph.get(instruction.position)[0];
        }
        if (breakout <= 0)
            return undefined;
        return instruction;
    }


    let listen_instruction = advanceInstructionToNextOfType(starting_instruction, PIDInstruction.InstructionType.LISTEN);
    //Generate map of keywords:
    let highlight_word_target = new Map<string, number>(); //word, target instruction
    let highlight_word_array = [];
    for ([target_instruction, word_array] of listen_instruction.operand.words)
    {
        //let extra_words_to_add = [];
        for (let word of word_array)
        {
            word = word.toLowerCase();
            //Don't highlight these, they're too simple:
            if (word === "yes" || word === "no")
                continue;
            if (script.id === 151 && word === "thing") //"good thing you made it" shouldn't trigger
                continue;
            highlight_word_target.set(word, target_instruction);
            highlight_word_array.push(word);
            if (true)//word === "monster" || word === "scream" || word === "specter")
            {
                let plural = word + "s";
                //extra_words_to_add.push(plural);
                highlight_word_target.set(plural, target_instruction);
                highlight_word_array.push(plural);
            }
            /*if (word === "die")
            {
                let changed_word = "died";
                //extra_words_to_add.push(changed_word);
                highlight_word_target.set(changed_word, target_instruction);
                highlight_word_array.push(changed_word);
            }*/
        }
        /*for (let word of extra_words_to_add)
        {
            word_array.push(word);
        }*/
    }

    let word_boundary = "\\b";
    if (__viewer_state.terminal_collection.language == "Japanese")
        word_boundary = "";
    let highlight_regex = new RegExp(word_boundary + highlight_word_array.join(word_boundary + "|" + word_boundary) + word_boundary, "gi")

    function highlightKeywordsAndOutputToElement(input: string, element:HTMLElement)
    {
        //Go through all highlighted words, find their instances:
        let matches = input.toLowerCase().matchAll(highlight_regex);
        let match_array = [];
        for (let match of matches)
        {
            let word = match[0];
            let index = match.index;
            //console.log(word + " matched at " + index);
            match_array.push([index, word.length, word]);
        }
        match_array = match_array.sort((a, b) => a[0] - b[0]);

        if (match_array.length === 0)
        {
            element.textContent = input;
            return;
        }
        //String them together:
        let last_index = 0;
        let match_array_index = 0;
        while (last_index < input.length)
        {
            let match = [input.length, 0, ""];
            if (match_array_index < match_array.length)
            {
                match = match_array[match_array_index];
            }
            let highlight_word = match[2];
            let highlight_word_length = match[1];
            let highlight_word_index = match[0];
            if (last_index !== highlight_word_index)
            {
                //Generate span from there:
                let span = document.createElement("span");
                span.textContent = input.substring(last_index, highlight_word_index);
                element.appendChild(span);
            }
            {
                let span = document.createElement("span")
                span.textContent = input.substring(highlight_word_index, highlight_word_index + highlight_word_length);
                //span.style.color = header_color;
                /*if (highlight_word === "gold")
                    span.style.color = "gold";
                else*/
                   span.style.color = "oklch(from " + header_color + " l calc(c * 0.5) h)";
                element.appendChild(span);
            }
            last_index = highlight_word_index + highlight_word_length;

            match_array_index += 1;
        }



    }

    function outputSimpleMessages(holder: HTMLElement, header:string, messages:string[], container_type:string = "p")
    {
        let max_width = "37ch"; //approximate; this isn't a monospace font
        let p = document.createElement(container_type);
        holder.appendChild(p);
        let description = document.createElement("div");
        description.textContent = header;
        description.style.fontWeight = "bold";
        description.style.color = header_color;
        description.style.maxWidth = max_width;
        p.appendChild(description);
        for (let message of messages)
        {
            let element = document.createElement("div");
            element.style.maxWidth = max_width; //approximate, this isn't a monospace font.
            highlightKeywordsAndOutputToElement(message, element);
            p.appendChild(element);
        }
        return p;
    }
    
    function outputSimpleMessageSingle(holder: HTMLElement, header: string, message: string, container_type: string = "p")
    {
        return outputSimpleMessages(holder, header, [message], container_type);
    }

    if (starting_instruction.type === PIDInstruction.InstructionType.SPEAK)
    {
        first_greeting = starting_instruction.operand.comments;
    }
    else if (starting_instruction.type === PIDInstruction.InstructionType.TEST_VARIABLE)
    {
        /*
        TEST_VARIABLE is generally the very first instruction, with the exception of Muller (#144)
        these things are true ONLY if they set variable properly:
        TEST_VARIABLE with value 0 mask 1 means the next instruction is the secondary, and the jump target is primary
        TEST_VARIABLE with a value 1 mask 1 means the next instruction is primary, and the jump target is secondary
        */
        if (starting_instruction.operand.mask === 1)
        {
            let fallthrough_instruction = script.instructions[starting_index + 1];
            fallthrough_instruction = advanceInstructionToNextOfType(fallthrough_instruction, PIDInstruction.InstructionType.SPEAK);
            let target_instruction = script.instructions[script.instructions_lookup.get(starting_instruction.operand.target_instruction)];
            target_instruction = advanceInstructionToNextOfType(target_instruction, PIDInstruction.InstructionType.SPEAK);
            first_greeting_description = "Initial greeting:";
            if (fallthrough_instruction.type !== PIDInstruction.InstructionType.SPEAK || target_instruction.type !== PIDInstruction.InstructionType.SPEAK)
            {
                let element = document.createElement("H1");
                element.textContent = "error: can't find speak instruction after testing variable";
                element.style.color = "red";
                container.appendChild(element);
            }
            else if (starting_instruction.operand.value === 0)
            {
                //Next instruction should be SPEAK and the secondary. Jump target should be SPEAK and is primary.
                second_greeting = fallthrough_instruction.operand.comments;
                first_greeting = target_instruction.operand.comments;
            }
            else if (starting_instruction.operand.value === 1)
            {
                //Next instruction should be SPEAK and is primary. Jump target should be SPEAK and is secondary.
                first_greeting = fallthrough_instruction.operand.comments;
                second_greeting = target_instruction.operand.comments;
            }
            else
            {
                console.log("what");
            }
        }
        else
        {
            console.log("don't know what to do with this");
        }
    }
    else if (starting_instruction.type === PIDInstruction.InstructionType.TEST_ENVIRONMENT)
    {
        let fallthrough_instruction = script.instructions[starting_index + 1];
        fallthrough_instruction = advanceInstructionToNextOfType(fallthrough_instruction, PIDInstruction.InstructionType.SPEAK);
        let target_instruction = script.instructions[script.instructions_lookup.get(starting_instruction.operand.target_instruction)];
        target_instruction = advanceInstructionToNextOfType(target_instruction, PIDInstruction.InstructionType.SPEAK);
        first_greeting = target_instruction.operand.comments;
        second_greeting = fallthrough_instruction.operand.comments;

        if (starting_instruction.operand.condition === "lock")
        {
            first_greeting_description = "Greeting when door is still locked:";
            second_greeting_description = "Greeting after door unlocks:";
        }
        else
        {
            first_greeting_description = "Greeting when " + starting_instruction.operand.condition + "ed:";
            second_greeting_description = "Greeting after:";
        }
    }

    //Process listen entries:
    class ListenOutputEntry
    {
        triggers: string[] = [];
        comments: string[] = [];
        descendants = new Map<number, boolean>();
    }
    let outputs = new Map<number, ListenOutputEntry>(); //target_position, entry
    let word_to_target_position = new Map<string, number>(); //word, target_position
    //highlight_word_target

    let words_that_should_be_topmost = new Map<number, boolean>(); //target_position, true

    for (let [target_position, word_array] of listen_instruction.operand.words)
    {
        let target_speak = script.instructions[script.instructions_lookup.get(target_position)]
        target_speak = advanceInstructionToNextOfType(target_speak, PIDInstruction.InstructionType.SPEAK);

        for (let word of word_array)
        {
            word_to_target_position.set(word, target_position);
            if (/*word === "death" || word === "name" ||*/ word === "no" || word === "yes")
            {
                words_that_should_be_topmost.set(target_position, true);
            }
            //try to trigger "death" from things that relate to the character's death:
            if ((script.id === 146 || script.id === 141 || script.id === 132 || script.id === 151 || script.id === 147) && word === "death")
            {
                words_that_should_be_topmost.set(target_position, true);
            }
        }

        let entry: ListenOutputEntry = new ListenOutputEntry();
        entry.triggers = word_array;
        entry.comments = target_speak.operand.comments;
        if (target_position === listen_instruction.position)
        {
            entry.comments = [];
        }
        for (let comment of target_speak.operand.comments)
        {
            let matches = comment.toLowerCase().matchAll(highlight_regex);
            let match_array = [];
            for (let match of matches)
            {
                let word = match[0];
                let new_target_position = highlight_word_target.get(word);
                if (new_target_position === target_position)
                {
                    continue;
                }
                entry.descendants.set(new_target_position, true);
                //console.log(String(target_position) + " (" + entry.triggers.join(", ") + ") leads to " + String(new_target_position));
            }
        }
        outputs.set(target_position, entry);
    }
    let listen_words_already_outputted = new Map<number, boolean>(); //number is target instruction of that word

    function handleProperNouns(triggers_in)
    {
        let triggers = [];
        for (let trigger of triggers_in)
        {
            if (__viewer_state.terminal_collection.storage.capslock_nouns.has(trigger))
            {
                trigger = trigger.toUpperCase();
            }
            else if (__viewer_state.terminal_collection.storage.proper_nouns.has(trigger))
            {
                trigger = capitalizeFirstLetter(trigger);
            }
            triggers.push(trigger);
        }
        return triggers;
    }
    function outputDescendantsOfStrings(holder:HTMLElement, strings_with_keywords: string[])
    {
        if (!strings_with_keywords) return;
        for (let string_with_keyword of strings_with_keywords)
        {
            let matches = string_with_keyword.toLowerCase().matchAll(highlight_regex);
            for (let match of matches)
            {
                let word = match[0];
                //Lookup instruction:
                //let target_instruction = word_to_target_position.get(word);
                let target_instruction = highlight_word_target.get(word); //use this, because it has the plurals and such we synthesized
                if (words_that_should_be_topmost.has(target_instruction)) //don't output this as a child
                {
                    continue;
                }
                if (listen_words_already_outputted.has(target_instruction)) continue;
                listen_words_already_outputted.set(target_instruction, true);
                let output = outputs.get(target_instruction);
                if (!output)
                {
                    console.log("no output?");
                    continue;
                }

                let holder_2 = document.createElement("div");
                holder.appendChild(holder_2);
                holder_2.style.marginLeft = "2ch";
                //holder_2.style.padding = "1ch";
                //holder_2.style.borderLeft = "1px solid white";
                //holder_2.style.borderTop = "1px solid white";
                //holder_2.style.borderBottom = "1px solid white";
                let result = outputSimpleMessages(holder_2, capitalizeFirstLetter(handleProperNouns(output.triggers).join(separator)) + colon, output.comments);

                outputDescendantsOfStrings(holder_2, output?.comments);
                //let outputs = new Map<number, ListenOutputEntry>(); //target_position, entry
                //let word_to_target_position = new Map<string, number>(); //word, target_position
            }

        }
    }



    outputSimpleMessages(container, first_greeting_description, first_greeting);
    outputDescendantsOfStrings(container, first_greeting);
    if (second_greeting.length > 0)
    {
        if (script.id === 130 || script.id === 146 || script.id === 151 || script.id === 152 || script.id === 154)
            second_greeting_description += " (never visible in-game)";
        outputSimpleMessages(container, second_greeting_description, second_greeting);
        outputDescendantsOfStrings(container, second_greeting);
    }

    //Now show listen:
    //outputSimpleMessageSingle(container, "Responses:", "", "div");
    //let listen_container = document.createElement("div");
    //container.appendChild(listen_container);
    //listen_container.style.paddingLeft = "4ch";
    //let first = true;
    //highlight_word_target
    for (let [target_instruction, entry] of outputs)
    {
        if (listen_words_already_outputted.has(target_instruction)) continue;
        listen_words_already_outputted.set(target_instruction, true);

        let result = outputSimpleMessages(container, capitalizeFirstLetter(handleProperNouns(entry.triggers).join(separator)) + colon, entry.comments);
        outputDescendantsOfStrings(container, entry.comments)
        /*if (first)
        {
            result.style.marginTop = "0";
            first = false;
        }*/
    }

    //Hardcoded output for the one example of complicated state in the game:
    if (script.id === 144)
    {
        outputSimpleMessages(container, "Yes, then no (or no, then yes):", script.instructions[script.instructions_lookup.get(306)].operand.comments);
    }

    let after_listen_speak_instruction = script.instructions[script.instructions_lookup.get(listen_instruction.position) + 1];
    after_listen_speak_instruction = advanceInstructionToNextOfType(after_listen_speak_instruction, PIDInstruction.InstructionType.SPEAK);
    //maybe this should be "starting speak instruction" but I don't think there are any scripts that both: 1. don't have a confused statement and 2. start on a non-speak statement
    if (after_listen_speak_instruction.position !== starting_instruction.position)
        outputSimpleMessages(container, "Confused:", after_listen_speak_instruction.operand.comments);




    //Output stuff that isn't reachable:
    let unspeakable_output = [];
    for (let i = starting_index; i < script.instructions.length; i += 1)
    {
        let instruction = script.instructions[i];
        if (instruction.position > ending_instruction_position)
        {
            break;
        }
        if (instructions_reachable_from_start.has(instruction.position))
        {
            continue;
        }
        if (instruction.type === PIDInstruction.InstructionType.SPEAK)
        {
            for (let comment of instruction.operand.comments)
            {
                unspeakable_output.push(comment);
            }
        }
    }
    if (unspeakable_output.length > 0)
    {
        outputSimpleMessages(container, "Unreachable comment" + (unspeakable_output.length > 1 ? "s" : "") + colon, unspeakable_output);
    }

    /*let instruction_reachable_from_start = new Map<number, boolean>();
    let starting_instruction_position = script.instructions[0].position;
    for (let instruction of script.instructions)
    {
        let current_instruction_position = instruction;
        let reaches_start = false;
        while (current_instruction_position !== -1)
        {
            let reachable_from = instruction_reachable_from.get(current_instruction_position);
        }
    }*/

    //let greeting = "";
    //let second_greeting = "";
    //let instructions_handled = new Map<number, boolean>(); //by position

    //let starting_index = script.instructions_lookup.get(starting_instruction_id);


    /*
    let instruction = scripts.instructions[current_index];
    while (true)
    {

    }*/

}

function PIDDisplayLevel(level_id: number, super_container:HTMLElement)
{
    let container = document.createElement("div");
    container.style.fontSize = "18px";
    super_container.appendChild(container);
    if (false)
    {
        //output dead people script identifiers:
        for (let script of __viewer_state.terminal_collection.storage.scripts)
        {
            let output_line = String(script.id);
            output_line += "\t";
            for (let instruction of script.instructions)
            {
                if (instruction.type === PIDInstruction.InstructionType.SPEAK)
                {
                    output_line += instruction.operand.comments.join(",");
                    break;
                }
            }
            console.log(output_line);
        }
    }
    //__viewer_state.terminal_collection.storage.scripts
    let level_name = __viewer_state.terminal_collection.level_names.get(level_id);
    if (level_name === "Scripts")
    {
        PIDDisplayScripts(container);
    }
    else if (level_name === "Messages")
    {
        PIDDisplayMessages(container)
    }
    else if (level_name === "Names")
    {
        PIDDisplayMiscellaneous(container)
    }
    else if (level_name === "Items")
    {
        PIDDisplayItems(container)
    }

    if (__viewer_state.terminal_collection.storage.scripts_on_level.has(level_id))
    {
        /*for (let i = 0; i <= 7; i += 1)
        {
            let example = document.createElement("div");
            example.style.color = lookupTerminalTextColor(i);
            example.style.fontWeight = "bold";
            example.textContent = "Test color #" + String(i);
            container.appendChild(example);
        }*/
        /*
        0 - bright green
        1 - white, 3 dark
        2 - bright red, 6 dark
        4 - teal
        5 - yellow
        7 - blue
        */
        let scripts = __viewer_state.terminal_collection.storage.scripts_on_level.get(level_id);
        let i = 0;
        //let color_lookup = [5, 4, 2, 0];
        //let color_lookup = [5, 0];
        let color_lookup = [5, 0, 4, 2];
        for (let script_id of scripts)
        {
            let script_index = __viewer_state.terminal_collection.storage.script_id_to_script_indice.get(script_id);
            let script = __viewer_state.terminal_collection.storage.scripts[script_index];


            let color_index = color_lookup[i % color_lookup.length];
            let color = lookupTerminalTextColor(color_index);

            let name = script.name;
            if (name.length === 0)
                name = "Previously Living Sentient Being #" + String(script.id - 128 + 1);
            //name += " (#" + String(script.id) + ")"; //for debugging
            {
                {
                    //need a targeting element because getting the original position of sticky headers is difficult:
                    let info_targeting_element = document.createElement("div");
                    info_targeting_element.id = getTerminalInfoId(script.id, true);
                    container.appendChild(info_targeting_element);
                }
                let info_element = document.createElement("a");
                info_element.textContent = name;
                info_element.style.color = color;
                info_element.id = getTerminalInfoId(script.id, false);
                info_element.classList.add("terminal-info");
                {
                    let page_url = makeURLForSearchParams(__viewer_state.terminal_collection.name, __viewer_state.terminal_collection.version, __viewer_state.terminal_collection.language, __viewer_state.level, script.id, 0);
                    info_element.href = page_url.href;
                }
                info_element.addEventListener("click", function (e) { scrollToTerminal(script.id, 0); e.preventDefault(); });
                container.appendChild(info_element);
            }
            if (String(script.id) in __viewer_state.scenario_data["scri images"])
            {
                let image_filename = __viewer_state.scenario_data["scri images"][String(script.id)];
                let image_element = document.createElement("img");
                container.appendChild(image_element);

                let target_url = new URL(getCurrentBaseURL()); //__scenarios_base_urls.get(__viewer_state.terminal_collection.name));
                target_url.pathname += __viewer_state.scenario_data["media path"];
                target_url.pathname += "Corpses/"
                target_url.pathname += image_filename;
                image_element.src = target_url.href;
                image_element.style.width = "100%";
                image_element.style.objectFit = "none";
                image_element.style.objectPosition = "center";
                image_element.style.paddingBottom = "1em";
                updateTerminalImageDimensions(image_element, target_url, false);
            }
            if (false)
            {
                let corpse_type_element = document.createElement("p");
                corpse_type_element.textContent = "Type: " + script.corpse_type;
                container.appendChild(corpse_type_element);
            }

            let conversation_flexbox = document.createElement("div");
            conversation_flexbox.style.width = "100%";
            conversation_flexbox.style.display = "flex";
            conversation_flexbox.style.flexDirection = "column";
            //conversation_container.style.justifyContent = "center";
            conversation_flexbox.style.alignItems = "center";
            container.appendChild(conversation_flexbox);

            let conversation_container = document.createElement("div");
            conversation_flexbox.appendChild(conversation_container);
            conversation_container.classList.add("pid-conversation-container"); //tagging for later
            if (script_id === 138)
            {
                //Treat this as two seperate conversations, since they essentially are.
                //FIXME write header "light is on"


                let header = document.createElement("div");
                header.textContent = "Flashlight is on:";
                header.style.color = color;
                header.style.fontWeight = "bold";
                conversation_container.appendChild(header);

                let holder = document.createElement("div");
                holder.style.marginLeft = "4ch";
                conversation_container.appendChild(holder);
                //Calculate positions of the two difference conversations.
                //Conversation 1 is the first instruction after the branch, to the last instruction before the branch target.
                //Conversation_2 is the first instruction of the branch target, all the way to the end.
                let conversation_1_start = script.instructions[1].position;
                let conversation_2_start = script.instructions[0].operand.target_instruction;
                let conversation_1_end = script.instructions[script.instructions_lookup.get(conversation_2_start) - 1].position;
                PIDHandleConversation(conversation_1_start, conversation_1_end, script, holder, color);
                //FIXME write header "light is off"

                header = document.createElement("div");
                header.textContent = "Flashlight is off:";
                header.style.color = color;
                header.style.fontWeight = "bold";
                conversation_container.appendChild(header);

                holder = document.createElement("div");
                holder.style.marginLeft = "4ch";
                conversation_container.appendChild(holder);

                PIDHandleConversation(conversation_2_start, script.instructions[script.instructions.length - 1], script, holder, color);
            }
            else
            {
                PIDHandleConversation(script.instructions[0].position, script.instructions[script.instructions.length - 1], script, conversation_container, color);
            }
            i += 1;
        }
    }
}

function terminalDisplayLevel(level_id: number, target_terminal_id: number)
{
    let level_name = __viewer_state.terminal_collection.level_names.get(level_id);
    //console.log("terminalDisplayLevel(" + level_id + ", " + String(target_terminal_id) + ")");
    let previous_page_position = window.scrollY;
    __viewer_state.level = level_id;

    let terminal_display_element = document.getElementById("terminal_display");
    if (!terminal_display_element) return;

    //Raster using document fragments, if that matters:
    let terminal_display_element_fragment = new DocumentFragment();
    //Use another container to deal with scrollbar gutters.
    //In Firefox, if we use 100cqw directly, it doesn't take into account the scrollbar despite scrollbar-gutter:stable being set.
    //So, this sets itself to 100% of the width of the parent - which DOES take that into account.
    //It then becomes the new source of 100 cqw.

    let supercontainer = document.createElement("div");
    supercontainer.classList.add("terminal-display-supercontainer");
    supercontainer.id = "terminal-display-supercontainer";
    terminal_display_element_fragment.appendChild(supercontainer);

    //Midcontainer is exclusively for overflowY. Because CSS life is a nightmare!
    let midcontainer = document.createElement("div");
    /*midcontainer.style.paddingRight = "20px";*/
    midcontainer.classList.add("terminal-display-midcontainer");
    supercontainer.appendChild(midcontainer);
    let container = document.createElement("div");
    container.classList.add("terminal-display-inner-container");
    container.id = "terminal-display-inner-container";
    container.autofocus = true;
    container.tabIndex = "1";
    midcontainer.appendChild(container);
    //Relayout:
    //let level_display_name = __viewer_state.terminal_collection.level_display_names[__viewer_state.terminal_collection.level_index_for_name.get(level_name)];

    //let language_data = __viewer_state.scenario_data["languages"][__viewer_state.terminal_collection.language];
    let media_base_url = new URL(getCurrentBaseURL()); //__scenarios_base_urls.get(__viewer_state.terminal_collection.name));
    if ("media path" in __viewer_state.scenario_data)
    {
        media_base_url.pathname += __viewer_state.scenario_data["media path"];
    }


    let set_main_container_width_override_to_default: boolean = true;
    if ("level media" in __viewer_state.scenario_data && String(level_id) in __viewer_state.scenario_data["level media"])
    {
        let media_id_in = __viewer_state.scenario_data["level media"][String(level_id)];

        let media_to_evalulate = [];
        if (typeof media_id_in === "string" || typeof media_id_in === "number")
        {
            media_to_evalulate.push(media_id_in);
        }
        else if (Array.isArray(media_id_in))
        {
            media_to_evalulate = media_id_in;
        }
        else
        {
            console.log("what is this?");
        }


        let movie_count = 0;
        for (let media_id of media_to_evalulate)
        {
            if ("media mapping" in __viewer_state.scenario_data && media_id in __viewer_state.scenario_data["media mapping"])
            {
                let media_extension = __viewer_state.scenario_data["media mapping"][media_id];
                if (media_extension === "webm")
                {
                    movie_count += 1;
                }
            }

        }

        let already_autoplayed = false;
        for (let media_id of media_to_evalulate)
        {
            let element_type = "img";

            let media_extension = "png";
            if ("media mapping" in __viewer_state.scenario_data && media_id in __viewer_state.scenario_data["media mapping"])
                media_extension = __viewer_state.scenario_data["media mapping"][media_id];

            let using_video_or_audio = false;
            if (media_extension === "webm")
            {
                element_type = "video";
                using_video_or_audio = true;
            }
            if (media_extension === "opus")
            {
                element_type = "audio";
                using_video_or_audio = true;
            }

            let media_element = document.createElement(element_type);

            let image_url = constructTerminalImageURL(media_base_url, media_id, false);
            //console.log("image_url = " + printableForm(image_url));
            let image_dimensions = updateTerminalImageDimensions(media_element, image_url, false);
            let min_width = Math.max(640, image_dimensions[0]);
            media_element.src = image_url.pathname;
            if (image_dimensions[0] > 0)
            {
                media_element.width = image_dimensions[0];
                media_element.style.width = String(image_dimensions[0]) + "px";
            }
            else
            {
                media_element.style.width = "640px";
            }
            if (using_video_or_audio)
            {
                if (movie_count < 3 && !already_autoplayed)
                {
                    media_element.autoplay = true;
                    already_autoplayed = true;
                }
                media_element.controls = true;
            }
            if (image_dimensions[1] > 0)
            {
                media_element.height = image_dimensions[1];
            }
            let do_not_set_zoom = false;
            if (!("scale level media to fullscreen" in __viewer_state.scenario_data))
            {
                if (image_dimensions[0] < 640 && image_dimensions[0] > 0)
                {
                    let half_margin = String((640 - image_dimensions[0]) / 2) + "px";
                    media_element.style.marginLeft = half_margin;
                    media_element.style.marginRight = half_margin;
                }
                if (image_dimensions[1] < 480 && image_dimensions[1] > 0)
                {
                    let half_margin = String((480 - image_dimensions[1]) / 2) + "px";
                    media_element.style.marginTop = half_margin;
                    media_element.style.marginBottom = half_margin;
                }
            }
            /*else if (__viewer_state.terminal_collection.name === "Prime Target")
            {
                media_element.style.zoom = "3";
                do_not_set_zoom = true;
            }*/
            else
            {
                media_element.style.marginInline = "auto";
                media_element.style.width = "640px";
                media_element.style.height = "auto";
            }

            media_element.style.marginTop = "20px";
            media_element.style.marginBottom = "20px";
            media_element.style.height = "auto";
            //image_dimensions[0]
            let max_media_scale = 10.0;
            if ("max level media scale" in __viewer_state.scenario_data)
            {
                max_media_scale = parseFloat(__viewer_state.scenario_data["max level media scale"]);
            }
            let min_chapter_zoom = 0.25;
            let size_relative_to_terminal = image_dimensions[0] / 640.0;
            let size_relative_to_terminal_inverse = 640.0 / image_dimensions[0]; //the time-honored programmer tradition of poorly named variables in complicated math
            /*if ("scale level media to fullscreen" in __viewer_state.scenario_data)
            {
                media_element.style.zoom = "calc(min(" + String(max_media_scale) + ", max(" + String(min_chapter_zoom) + ", min(var(--max-terminal-scaling-factor) * " + String(size_relative_to_terminal_inverse) + " , 100cqw / " + String(image_dimensions[0]) + "px))))";
            }
            else*/
            if (!do_not_set_zoom)
            {
                let cqw = "100cqw";
                if (browserUsingFirefoxWebEngine())
                {
                    //Firefox using scrollbar gutters and zoom and whatever else seem to work differently than Safari and Chrome, so just nudge things down, to prevent a horizontal scroll bar:
                    cqw = "98cqw";
                }
                media_element.style.zoom = "calc(min(" + String(max_media_scale) + ", max(" + String(min_chapter_zoom) + ", min(var(--max-terminal-scaling-factor) * " + String(size_relative_to_terminal_inverse) + " , " + cqw + " / " + String(min_width) + "px))))";
            }
            if (image_dimensions[0] > 0)
                media_element.style.minWidth = String(image_dimensions[0]) + "px";
            if (image_dimensions[1] > 0)
                media_element.style.minHeight = String(image_dimensions[1]) + "px";
            media_element.id = "chapter_screen";
            container.appendChild(media_element);

            //let avoid_wide_main_container: boolean = false;
            let container_width_override: string = "100%";
            //if (image_dimensions[0] >= 1000.0 && image_dimensions[1] < 640.0)
            if ("level image splits" in __viewer_state.scenario_data && String(level_id) in __viewer_state.scenario_data["level image splits"])
            {
                //avoid_wide_main_container = true;
                container_width_override = "";
                //Split up image vertically:
                let splits = __viewer_state.scenario_data["level image splits"][String(level_id)].slice();

                splits.push(image_dimensions[0]);

                let max_segment_width = 0;

                for (let i = 0; i < splits.length; i += 1)
                {
                    let starting_x = 0;
                    if (i !== 0)
                    {
                        starting_x = splits[i - 1];
                    }
                    let ending_x = splits[i];
                    let segment_width = ending_x - starting_x;
                    if (segment_width > max_segment_width)
                    {
                        max_segment_width = segment_width;
                    }
                }

                let vertical_container = document.createElement("div");
                vertical_container.style.display = "flex";
                vertical_container.style.flexDirection = "column";
                vertical_container.style.padding = "0";
                vertical_container.style.margin = "0";

                //vertical_container.style.zoom = "calc(min(" + String(640.0 / max_split_width) + " * var(--max - terminal - scaling - factor) / var(--screen - scaling), (100cqw / 1px) / (var(--screen-scaling) * " + String(640.0) + ")))";

                let extra_space_multiplier = max_segment_width / 640.0;
                if (max_segment_width > 640.0)
                {
                    container_width_override = String(max_segment_width * 2.0 + 350.0 + 50.0) + "px"; //FIXME lots of hardcoded values and extra values here
                }
                //vertical_container.style.zoom = "calc(min(var(--max-terminal-scaling-factor) / var(--screen-scaling), (100cqw / 1px) / (640 * var(--screen-scaling))))";
                container.appendChild(vertical_container);
                for (let i = 0; i < splits.length; i += 1)
                {
                    let starting_x = 0;
                    if (i !== 0)
                    {
                        starting_x = splits[i - 1];
                    }
                    let ending_x = splits[i];
                    let segment_width = ending_x - starting_x;
                    let vertical_image = document.createElement("div");
                    let segment_width_relative_to_terminal_inverse = 640.0 / max_segment_width;
                    vertical_image.style.width = String(segment_width) + "px";
                    vertical_image.style.height = String(image_dimensions[1]) + "px";
                    vertical_image.style.backgroundImage = "url(\"" + image_url.pathname + "\")";
                    vertical_image.style.backgroundRepeat = "no-repeat";
                    vertical_image.style.backgroundPosition = String(-starting_x) + "px 0px";
                    if (i === splits.length - 1 || true)
                    {
                        //vertical_image.style.alignSelf = "flex-end";
                        //vertical_image.style.marginLeft = String(max_segment_width - segment_width) + "px";
                        //vertical_image.style.marginLeft = "calc(min(100% - " + String(segment_width) + "px, " + String(max_segment_width - segment_width) + "px))";
                        // vertical_image.style.marginLeft = "calc(min(100% - " + String(segment_width) + "px, " + String(max_segment_width - segment_width) + "px))";
                        vertical_image.style.marginLeft = "auto";
                        vertical_image.style.marginRight = "auto";
                    }
                    vertical_image.id = "chapter_screen_vertical";
                    //let max_zoom = 640.0 / segment_width;
                    let max_zoom = 1.0;
                    //vertical_image.style.zoom = "calc(min(" + max_zoom + " * var(--max-terminal-scaling-factor), (100cqw / 1px) / (" + String(segment_width) + " * var(--screen-scaling))))";
                    //vertical_image.style.zoom = "calc(min(" + max_zoom + " * var(--max-terminal-scaling-factor), (100cqw / 1px) / (" + String(segment_width) + " * var(--screen-scaling))))";
                    vertical_image.style.zoom = "calc(min(" + String(segment_width_relative_to_terminal_inverse * extra_space_multiplier) + " * var(--max-terminal-scaling-factor) / var(--screen-scaling), (100cqw / 1px) / (var(--screen-scaling) * " + String(segment_width) + ")))";
                    vertical_container.appendChild(vertical_image);
                    media_element.style.display = "none";
                }
                /*let x_position = 0;
                let segment_width = image_dimensions[0] / 3.0;
                while (x_position < image_dimensions[0])
                {
                    let vertical_image = document.createElement("div");
                    vertical_image.style.width = String(segment_width) + "px";
                    vertical_image.style.height = String(image_dimensions[1]) + "px";
                    vertical_image.style.backgroundImage = "url(\"" + image_url.pathname + "\")";
                    vertical_image.style.backgroundRepeat = "no-repeat";
                    vertical_image.style.backgroundPosition = String(-x_position) + "px 0px";
                    container.appendChild(vertical_image);

                    x_position += segment_width;
                }*/
            }

            if (false && container_width_override.length > 0 && image_dimensions[0] >= 1000.0) //infinity end screen-style level images, show them at full size
            {
                //console.log("container_width_override = " + container_width_override);
                min_chapter_zoom = 1.5;
                document.documentElement.style.setProperty("--terminal-main-container-width-override", container_width_override);
                set_main_container_width_override_to_default = false;
            }
        }
    }
    if ("level sounds" in __viewer_state.scenario_data && String(level_id) in __viewer_state.scenario_data["level sounds"])
    {
        let media_value = __viewer_state.scenario_data["level sounds"][String(level_id)];
        let media_array = [media_value];
        if (typeof media_value !== "string" && Array.isArray(media_value))
        {
            media_array = media_value;
        }
        let autoplay_used = false;
        for (let media_id of media_array)
        {
            let file_name = __viewer_state.scenario_data["sound resource filename"][media_id];
            let sound_url = new URL(media_base_url);
            sound_url.pathname += file_name;

            let sound_element = document.createElement("audio");
            sound_element.src = sound_url.href;
            sound_element.controls = true;
            if (!autoplay_used && !("do not autoplay" in __viewer_state.scenario_data && __viewer_state.scenario_data["do not autoplay"][media_id]))
            {
                sound_element.autoplay = true;
                autoplay_used = true;
            }
            sound_element.style.width = "100%";
            container.appendChild(sound_element);
        }
    }
    if (false && set_main_container_width_override_to_default)
    {
        document.documentElement.style.setProperty("--terminal-main-container-width-override", "calc(640px * var(--max-terminal-scaling-factor) + var(--configuration-sidebar-width))"); /* FIXME this is WRONG. Added 300px as a safety just for now */
    }
    if ("level transcripts" in __viewer_state.scenario_data && String(level_id) in __viewer_state.scenario_data["level transcripts"])
    {
        let transcript = __viewer_state.scenario_data["level transcripts"][String(level_id)];
        let header = document.createElement("H2");
        header.textContent = "Transcript:";
        header.style.textAlign = "center";
        container.appendChild(header);
        let text_element = document.createElement("div");
        text_element.style.whiteSpace = "pre-wrap";
        text_element.style.maxWidth = "640px";
        text_element.style.marginInline = "auto";
        text_element.textContent = transcript;
        container.appendChild(text_element);
    }

    let parse_state: TerminalParseState = new TerminalParseState();
    let level: Level = new Level();
    __viewer_state.terminal_collection.level = level;
    level.level_id = level_id;
    if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
    {
        let terminals: StorageMDXBLA = <StorageMDXBLA>__viewer_state.terminal_collection.storage;
        let level_xml = terminals.levels_xml.get(level_id);
        if (!level_xml) return;
        //console.log("level_xml = " + printableForm(level_xml));

        //console.log("image_base_url.pathname = " + image_base_url.pathname);

        let terminal_nodes = level_xml.querySelectorAll("TERMINAL");

        /*let have_terminal_with_multiple_sections: boolean = false;
        for (let terminal_node of terminal_nodes)
        {
            let modes_nodes = terminal_node.querySelectorAll("MODE");
            if (modes_nodes.length > 1)
            {
                have_terminal_with_multiple_sections = true;
                break;
            }
        }*/



        for (let terminal_node of terminal_nodes)
        {
            let terminal: Terminal = new Terminal();
            level.terminals.push(terminal);

            terminal.id = parseInt(terminal_node.getAttribute("id"));
            let section_nodes = terminal_node.querySelectorAll("MODE");
            //for (let section_id = 0; section_id < section_nodes.length; section_id += 1)
            for (let section_node of section_nodes)
            {
                let section_name = section_node.getAttribute("name");
                let section_id = parseInt(section_name);

                let section: TerminalSection = new TerminalSection();
                terminal.sections.push(section);
                section.section_type = section_id;

                //console.log("mode_name = " + mode_name);

                /*let info_header = document.createElement("div");
                info_header.classList.add("terminal-subheader");
                container.appendChild(info_header);*/



                //Possible subelements: LOGON, SCREEN, LOGOFF, TELEPORT
                let screen_nodes = section_node.querySelectorAll("LOGON,SCREEN,LOGOFF");
                for (let screen_node of screen_nodes)
                {
                    let screen: TerminalScreen = new TerminalScreen();
                    section.screens.push(screen);

                    //Fill out screen:

                    //Lay it out:


                    if (screen_node.nodeName === "LOGON" || screen_node.nodeName === "LOGOFF") //amusingly, the 360 version has a bug where it will always show "opening connection to" even when logging off.
                    {
                        //screen.margin_text.header_left_text = "Opening Connection to \u00DF.4.5-23"; //ß
                        screen.margin_text.header_left_text = lookupTranslatedString("UI_Terminal_Logon_TopLeft");
                        screen.margin_text.header_right_text = lookupTranslatedString("UI_Terminal_Logon_TopRight");
                    }
                    else if (screen_node.nodeName === "SCREEN")
                    {
                        //screen.header_left_text = "UESCTerm 802.11 (remote override)";
                        screen.margin_text.header_left_text = lookupTranslatedString("UI_Terminal_Main_TopLeft");
                        screen.margin_text.header_right_text = lookupTranslatedString("UI_Terminal_Main_TopRight");
                    }
                    /*else if (screen_node.nodeName === "LOGOFF")
                    {
                        screen.margin_text.header_left_text = "Disconnecting...";
                    }*/


                    //screen.header_right_text = "0844 05.10.2337"; //constant for XBLA?

                    if (screen_node.nodeName === "LOGON")
                    {
                        screen.screen_layout_method = TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW;
                    }
                    else if (screen_node.nodeName === "LOGOFF")
                    {
                        screen.screen_layout_method = TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW;
                    }
                    else if (screen_node.nodeName === "SCREEN")
                    {
                        screen.screen_layout_method = TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT;
                    }


                    let image_name: string = screen_node.getAttribute("pict");
                    screen.image_url = constructTerminalImageURL(media_base_url, image_name, false);

                    let text_nodes = screen_node.querySelectorAll("TEXT");
                    let first: boolean = true;
                    for (let text_node of text_nodes)
                    {
                        if (first)
                        {
                            first = false;
                        }
                        else
                        {
                            screen.lines.push("");
                        }

                        let terminal_lookup_string = text_node.textContent;
                        let looked_up_text_node = terminals.strings_xml.querySelector("STRING[_locID=" + JSON.stringify(terminal_lookup_string) + "]");
                        let terminal_string = "";

                        if (looked_up_text_node)
                        {
                            terminal_string = looked_up_text_node.textContent;
                        }
                        else
                        {
                            terminal_string = terminal_lookup_string;
                        }
                        screen.lines.push(terminal_string);

                        if (looked_up_text_node)
                        {
                            //The comments hold secrets:
                            let comment_iterator = document.createNodeIterator(looked_up_text_node, NodeFilter.SHOW_COMMENT);
                            let comment_node = comment_iterator.nextNode();
                            while (comment_node)
                            {
                                let comment_extraction_match = comment_node.nodeValue.match(/_locComment_text="(.*?)"/)
                                let comment_extracted = comment_extraction_match ? comment_extraction_match[1] : "";
                                if (comment_extracted.length > 0)
                                {
                                    screen.line_comments[screen.lines.length - 1] = comment_extracted;
                                    //console.log("comment_extracted = " + comment_extracted);
                                }
                                //console.log("comment_node = " comment_node + " " + printableForm(comment_node));
                                //console.log("nodevalue = " + comment_node.nodeValue);
                                comment_node = comment_iterator.nextNode();
                            }
                        }
                    }


                    /*let text_nodes = screen_node.querySelectorAll("TEXT");
                    let first:boolean = true;

                    let bold_state = false;
                    let italic_state = false;
                    let underline_state = false;
                    let color_index = 0;*/

                    /*for (let text_node of text_nodes)
                    {
                        if (!first)
                        {
                            //FIXME hack, use a better method
                            let blank_line = document.createElement("div");
                            blank_line.innerHTML = "&nbsp;";
                            screen_text_element.appendChild(blank_line);
                        }
                        else
                        {
                            first = false;
                        }
                        let terminal_lookup_string = text_node.textContent;
                        let looked_up_text_node = terminals.strings_xml.querySelector("STRING[_locID=" + JSON.stringify(terminal_lookup_string) + "]");
                        let terminal_string = "";

                        if (looked_up_text_node)
                        {
                            terminal_string = looked_up_text_node.textContent;
                        }
                        else
                        {
                            terminal_string = terminal_lookup_string;
                        }

                        if (true && looked_up_text_node)
                        {
                            //The comments hold secrets:
                            let comment_iterator = document.createNodeIterator(looked_up_text_node, NodeFilter.SHOW_COMMENT);
                            let comment_node = comment_iterator.nextNode();
                            while (comment_node)
                            {
                                let comment_extraction_match = comment_node.nodeValue.match(/_locComment_text="(.*?)"/)
                                let comment_extracted = comment_extraction_match ? comment_extraction_match[1] : "";
                                if (comment_extracted.length > 0)
                                {

                                    //console.log("comment_extracted = " + comment_extracted);
                                }
                                //console.log("comment_node = " comment_node + " " + printableForm(comment_node));
                                //console.log("nodevalue = " + comment_node.nodeValue);
                                comment_node = comment_iterator.nextNode();
                            }
                        }*/



                    /* t_b, t_i, t_u */

                    /*let createSpanForState = function(span_text, parent_node) {
                        if (span_text.length === 0) return;
                        let result = document.createElement("span");
                        if (bold_state)
                            result.classList.add("t_b");
                        if (italic_state)
                            result.classList.add("t_i");
                        if (underline_state)
                            result.classList.add("t_u");
                        //console.log("__viewer_state.scenario_data = " + printableForm(__viewer_state.scenario_data));
                        result.classList.add("t_c" + color_index);
                        //if (span_text.includes("&amp;"))
                        if (/&[a-z]+;/.test(span_text))
                        {
                            //The Japanese version includes &amp;, &lt;, etc. If we have that, use innerHTML so it's parsed correctly:
                            //FIXME does XBLA's engine interpret these correctly? It might literally display &amp;
                            result.innerHTML = span_text;
                        }
                        else
                        {
                            //Otherwise, use textContent because the other ones don't.
                            result.textContent = span_text;
                        }


                        parent_node.appendChild(result);
                    }

                    //console.log("Parsing " + terminal_lookup_string + " \"" + terminal_string + "\"");
                    let text_element = document.createElement("div");
                    screen_text_element.appendChild(text_element);
                    let last_span_text = "";
                    for (let i = 0; i < terminal_string.length; i += 1)
                    {
                        let c = terminal_string[i];
                        if (c === "$")
                        {
                            createSpanForState(last_span_text, text_element);
                            last_span_text = "";
                            i += 1;
                            //Parse next:
                            c = terminal_string[i];
                            if (c === 'B')
                            {
                                bold_state = true;
                            }
                            else if (c === 'b')
                            {
                                bold_state = false;
                            }
                            else if (c === 'I')
                            {
                                italic_state = true;
                            }
                            else if (c === 'i')
                            {
                                italic_state = false;
                            }
                            else if (c === 'U')
                            {
                                underline_state = true;
                            }
                            else if (c === 'u')
                            {
                                underline_state = false;
                            }
                            else if (c === 'C')
                            {
                                i += 1;
                                c = terminal_string[i];
                                let c_i = parseInt(c);
                                if (c_i >= 0 && c_i <= 7)
                                {
                                    color_index = c_i;
                                }
                            }
                        }
                        else if (c === "\r" || c === "\n")
                        {
                            createSpanForState(last_span_text, text_element);
                            last_span_text = "";
                            if (text_element.childElementCount > 0)
                            {
                                text_element = document.createElement("div");
                                screen_text_element.appendChild(text_element);
                            }
                        }
                        else
                        {
                            last_span_text += c;
                        }
                    }
                    createSpanForState(last_span_text, text_element);
                    //text_element.textContent = terminal_string;
                }*/

                    if (screen_node.nodeName === "LOGON" || screen_node.nodeName === "LOGOFF")
                    {
                        //screen.margin_text.footer_left_text = "CAS.qterm//CyberAcme Systems Inc.";
                        screen.margin_text.footer_left_text = lookupTranslatedString("UI_Terminal_Logon_BottomLeft");
                    }
                    else if (screen_node.nodeName === "SCREEN")
                    {
                        //screen.margin_text.footer_left_text = "PgUp/PgDown/Arrows To Scroll";
                        screen.margin_text.footer_left_text = lookupTranslatedString("UI_Terminal_Main_BottomLeft");
                    }
                    if (screen_node.nodeName === "LOGON" || screen_node.nodeName === "LOGOFF")
                    {
                        screen.margin_text.footer_right_text = "<931.461.60231.14.vt920>";
                        screen.margin_text.footer_right_text = lookupTranslatedString("UI_Terminal_Logon_BottomRight");
                    }
                    else if (screen_node.nodeName === "SCREEN")
                    {
                        //screen.footer_right_text = "Return/Enter To Acknowledge";
                        screen.margin_text.footer_right_text = lookupTranslatedString("UI_Terminal_Main_BottomRight");
                    }
                }


                let teleport_node = section_node.querySelector("TELEPORT");
                if (teleport_node)
                {
                    let teleport_destination = teleport_node.getAttribute("dest");
                    let teleport_destination_int: number = parseInt(teleport_destination);
                    //section.teleport_description = teleport_destination;

                    //let destination_is_level:boolean = false;
                    /*if (teleport_destination_int === -256)
                    {
                        section.teleport_destination = 28;
                        section.teleport_type = TerminalSectionTeleportType.LEVEL;
                        section.teleport_description = "End screen";
                        //teleport_destination_int = -28;
                        //destination_is_level = true;
                    }
                    else if (teleport_destination_int <= 0)*/
                    if (teleport_destination_int <= 0)
                    {
                        let level_index: number = -teleport_destination_int;
                        if (level_index < __viewer_state.terminal_collection.level_names.size || level_index === 256)
                        {
                            section.teleport_type = TerminalSectionTeleportType.LEVEL;
                            section.teleport_destination = level_index;
                            //section.teleport_description = __viewer_state.terminal_collection.level_names[level_index];
                            //teleport_destination_description = __viewer_state.terminal_collection.level_names[level_index];
                            //destination_is_level = true;
                        }
                    }
                    else if (teleport_destination_int > 0)
                    {
                        section.teleport_type = TerminalSectionTeleportType.POLYGON;
                        section.teleport_destination = teleport_destination_int;
                        //section.teleport_description = "Polygon " + String(teleport_destination_int);
                    }
                }
            }
            //container.appendChild(document.createElement("br"));
        }

        constructLevelHTML(level, container);


        let basic_nodes = level_xml?.querySelectorAll("BASIC");
        for (let basic_node of basic_nodes)
        {
            if (basic_node.hasAttribute("header"))
            {
                let header_text = basic_node.getAttribute("header");
                let header_element = document.createElement("div");
                header_element.classList.add("terminal-info");
                header_element.innerHTML = header_text;
                container.appendChild(header_element);
            }
            let things_to_display = basic_node.querySelectorAll(":scope > IMAGE, :scope > TEXT");
            for (let display_node of things_to_display)
            {
                if (display_node.nodeName === "IMAGE")
                {
                    let image_container = document.createElement("div");
                    container.appendChild(image_container);
                    image_container.style.position = "relative";
                    image_container.style.display = "inline-block";
                    image_container.classList.add("raw_image_container");

                    let image_src = display_node.getAttribute("src");
                    let image_element = document.createElement("img");
                    let image_url = constructTerminalImageURL(media_base_url, image_src, false);
                    //image_element.style.width = "100%";
                    let image_dimensions = updateTerminalImageDimensions(image_element, image_url, false);
                    image_container.appendChild(image_element);

                    //Make sure the maximum size is Big, because we want the same impression it gave on monitors back in 1995:
                    //(this should really be 2.25, but the header doesn't work with that)
                    //FIXME yes this is hardcoded to this one end screen image, make it more general or whatever
                    image_container.style.zoom = "calc(min(1.5, 100cqw / " + String(image_dimensions[0]) + "px))";

                    image_element.src = image_url.pathname;

                    let text_node = display_node.querySelector("TEXT");
                    if (text_node)
                    {
                        let text_element = document.createElement("div");
                        text_element.classList.add("raw_image_text_overlay");
                        image_container.appendChild(text_element);
                        text_element.style.cssText = text_node.getAttribute("style");
                        //console.log("text_element.style.cssText = " + text_element.style.cssText);
                        //console.log("text_node.textContent = " + text_node.textContent);
                        text_element.appendChild(rasterTextForClassicFormattingSingular(text_node.getAttribute("colorPrefix") + text_node.textContent));
                        //text_element.textContent = text_node.textContent;
                    }

                }
                else if (display_node.nodeName === "TEXT")
                {
                    let text_element = document.createElement("p");
                    text_element.classList.add("raw_text");
                    container.appendChild(text_element);

                    //text_element.classList.add("terminal_text");
                    //text_element.style.zoom = "0.5";
                    //text_element.textContent = display_node.textContent;
                    if (display_node.hasAttribute("identifier"))
                    {
                        let description_element = document.createElement("div");
                        description_element.textContent = display_node.getAttribute("identifier") + ":";
                        description_element.style.fontWeight = "bold";
                        description_element.classList.add("t_c0");
                        //description_element.style.color = lookupTerminalTextColor(0);
                        text_element.appendChild(description_element);

                    }
                    //text_element.appendChild(rasterTextForClassicFormattingSingular(display_node.textContent));
                    let content_element = document.createElement("div");
                    content_element.textContent = display_node.textContent;
                    text_element.appendChild(content_element);
                }
            }
        }
    }
    else if (TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
    {
        //Parse level text:
        //Format: https://gist.github.com/marrub--/98af41f36e15a277088b220a6a9f4244#terminal-code
        /*
        Possible hash lines:

        Terminal start:
        #TERMINAL 0
        Terminal end:
        #ENDTERMINAL 0

        Sections/modes:
        #UNFINISHED
        #FINISHED
        #FAILURE
        #SUCCESS

        End of section:
        #END

        Teleports:
        #INTERLEVEL TELEPORT 1
        #INTRALEVEL TELEPORT 112

        Logon screen:
        Logon screens only show one line of text, 72 characters long. Aligned to center.
        #LOGON 1000
        #LOGOFF 1001

        Displays text. 72 characters per line, 22 lines per page.
        #INFORMATION
        Same as above, but teleports to level at end:
        #BRIEFING 7

        From M1. Shows a map centered on polygon, with the polygon circled, on the left. 45 characters per line, 22 lines per page.
        #CHECKPOINT 1

        Show picture on left:
        #PICT 1000
        Show picture on right:
        #PICT 1000 RIGHT
        Alignment can be LEFT, RIGHT or CENTER. CENTER displays only an image, no text. Default alignment is LEFT.

        all lights and platforms with this tag activate:
        #TAG
        plays sound:
        #SOUND sound_number
        TV static sound from Aleph One:
        #STATIC duration
        Lines starting with ; are comments.
        Unknown, might exist:
        #CAMERA
        #MOVIE
        #TRACK

        Looking at the game source, it seems it might be possible for # commands to happen in the middle of a line.
        I'm not sure if any scenario uses that, assuming it's possible. Still this code might support it?
        */

        class TextLimit {
            characters: number = -1;
            lines: number = -1;
        }
        let text_limits_for_layout: TextLimit[] = [];
        for (let type of Object.values(TerminalScreenLayoutMethod))
        {
            text_limits_for_layout[type] = new TextLimit();
        }
        let default_characters = 44;
        let default_secondary_characters = 71;
        let default_secondary_characters_copy = default_secondary_characters;
        let default_lines = 22;
        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            //61 is the only one that fits though
            default_secondary_characters = 62;  //63; //63;//63;
            default_secondary_characters_copy = default_secondary_characters;
            default_lines = 18;
        }
        if (__viewer_state.terminal_collection.language === "Japanese" && __viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            default_secondary_characters = 36.55;  //37;
            default_lines = 14;
        }
        if ("terminal default characters" in __viewer_state.scenario_data)
        {
            default_characters = parseInt(__viewer_state.scenario_data["terminal default characters"]);
        }

        text_limits_for_layout[TerminalScreenLayoutMethod.UNKNOWN].characters = -1;
        text_limits_for_layout[TerminalScreenLayoutMethod.UNKNOWN].lines = -1;

        text_limits_for_layout[TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW].characters = default_secondary_characters_copy;
        text_limits_for_layout[TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW].lines = 1;

        text_limits_for_layout[TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW].characters = default_secondary_characters_copy;
        text_limits_for_layout[TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW].lines = 1;

        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT].characters = default_characters;
        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT].lines = default_lines;

        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT].characters = default_characters;
        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT].lines = default_lines;

        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_CENTER].characters = 0;
        text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_CENTER].lines = 0;

        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            //evidence for 30 vs 31: 01-00, "Alien infiltration of this area is high;"
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].characters = 30; //31;
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].lines = default_lines;
        }
        else
        {
            //??? does anyone use checkpoint in M2?
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].characters = default_characters;
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].lines = default_lines;
        }

        text_limits_for_layout[TerminalScreenLayoutMethod.INFORMATION_TEXT].characters = default_secondary_characters;
        text_limits_for_layout[TerminalScreenLayoutMethod.INFORMATION_TEXT].lines = default_lines;

        text_limits_for_layout[TerminalScreenLayoutMethod.BRIEFING_TEXT].characters = default_secondary_characters;
        text_limits_for_layout[TerminalScreenLayoutMethod.BRIEFING_TEXT].lines = default_lines;

        let count_english_as_half_towards_limits = false;
        if (__viewer_state.terminal_collection.language === "Japanese" && TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
        {
            text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT].characters = 25;
            text_limits_for_layout[TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT].lines = 16; //observed in M∞ and M2
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].characters = 16.60;  //17;
            text_limits_for_layout[TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT].lines = default_lines;
            count_english_as_half_towards_limits = true;
        }

        //From STR# 135:
        let str_135 = lookupDefaultSettingCombinePyramid("STR#", "135");

        let logon_margin_text = new MarginText();
        logon_margin_text.header_left_text = str_135[2 - 1]; //2, \u00DF for ß
        logon_margin_text.header_right_text = str_135[10 - 1]; //10
        logon_margin_text.footer_left_text = str_135[3 - 1] //3
        logon_margin_text.footer_right_text = str_135[4 - 1] //4

        let logoff_margin_text = new MarginText();
        logoff_margin_text.header_left_text = str_135[8 - 1] //8
        logoff_margin_text.header_right_text = str_135[10 - 1]; //10
        logoff_margin_text.footer_left_text = str_135[3 - 1] //3
        logoff_margin_text.footer_right_text = str_135[4 - 1] //4

        let active_margin_text = new MarginText();
        active_margin_text.header_left_text = str_135[5 - 1]; //5
        active_margin_text.header_right_text = str_135[10 - 1]; //10
        active_margin_text.footer_left_text = str_135[6 - 1]; //6
        active_margin_text.footer_right_text = str_135[7 - 1]; //7


        if (__viewer_state.terminal_collection.language === "Japanese" && __viewer_state.terminal_collection.type == TerminalCollectionType.M1)
        {
            logon_margin_text.header_left_text = "ß.4.5-23 と接続開始中"; //2
            //logon_margin_text.header_right_text = str_135[10 - 1]; //10
            //logon_margin_text.footer_left_text = "CAS.qterm//CyberAcme Systems Inc."; //3
            //logon_margin_text.footer_right_text = "<931.461.60231.14.vt920>"; //4

            logoff_margin_text.header_left_text = "接続切断..."; //8
            //logoff_margin_text.header_right_text = str_135[10 - 1]; //10
            //logoff_margin_text.footer_left_text = "CAS.qterm//CyberAcme Systems Inc."; //3
            //logoff_margin_text.footer_right_text = "<931.461.60231.14.vt920>"; //4

            //active_margin_text.header_left_text = "UESCTerm 802.11 (remote override)"; //5
            //active_margin_text.header_right_text = str_135[10 - 1]; //10
            active_margin_text.footer_left_text = "PgUp/PgDown/矢印キーでスクロール"; //6
            active_margin_text.footer_right_text = "Return/Enterキーで了解"; //7
        }


        let storage: StorageBaseGame = <StorageBaseGame>__viewer_state.terminal_collection.storage;
        //We split #commands onto their own line, for easier processing:
        //FIXME find a terminal where that actually matters.

        let in_base_game_japanese: boolean = false;
        let terminalStringLength = function (string: string) {
            return string.length;
        }
        if (__viewer_state.terminal_collection.language === "Japanese" && TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
        {
            in_base_game_japanese = true;
            //From Osaka-12.bdf, converted by fondu:
            let osaka_character_widths = { " ": 4, "!": 3, "\"": 5, "#": 9, "$": 7, "%": 9, "&": 9, "'": 3, "(": 5, ")": 5, "*": 8, "+": 7, ",": 4, "-": 7, ".": 3, "/": 7, "0": 8, "1": 8, "2": 8, "3": 8, "4": 8, "5": 8, "6": 8, "7": 8, "8": 8, "9": 8, ":": 3, ";": 4, "<": 6, "=": 7, ">": 6, "?": 8, "@": 10, "A": 9, "B": 8, "C": 8, "D": 8, "E": 7, "F": 7, "G": 8, "H": 8, "I": 5, "J": 7, "K": 8, "L": 7, "M": 9, "N": 8, "O": 8, "P": 8, "Q": 8, "R": 8, "S": 8, "T": 8, "U": 8, "V": 9, "W": 11, "X": 7, "Y": 7, "Z": 7, "[": 4, "\\": 7, "]": 4, "^": 4, "_": 8, "`": 4, "a": 7, "b": 7, "c": 7, "d": 7, "e": 7, "f": 6, "g": 7, "h": 7, "i": 5, "j": 6, "k": 7, "l": 5, "m": 11, "n": 7, "o": 7, "p": 7, "q": 7, "r": 6, "s": 7, "t": 6, "u": 7, "v": 7, "w": 11, "x": 7, "y": 7, "z": 7, "{": 5, "|": 3, "}": 5, "~": 8, "Ä": 7, "Å": 1, "Ç": 9, "É": 12, "Ñ": 12, "Ö": 12, "Ü": 12, "á": 12, "à": 12, "â": 12, "ä": 12, "ã": 12, "å": 12, "ç": 12, "é": 12, "è": 12, "ê": 12, "ë": 12, "í": 12, "ì": 12, "î": 12, "ï": 12, "ñ": 12, "ó": 12, "ò": 12, "ô": 12, "ö": 12, "õ": 12, "ú": 12, "ù": 12, "û": 12, "ü": 12, "†": 6, "°": 6, "¢": 6, "£": 6, "§": 6, "•": 6, "¶": 6, "ß": 6, "®": 6, "©": 6, "™": 6, "´": 6, "¨": 6, "≠": 6, "Æ": 6, "Ø": 6, "∞": 6, "±": 6, "≤": 6, "≥": 6, "¥": 6, "µ": 6, "∂": 6, "∑": 6, "∏": 6, "π": 6, "∫": 6, "ª": 6, "º": 6, "Ω": 6, "æ": 6, "ø": 6, "¿": 6, "¡": 6, "¬": 6, "√": 6, "ƒ": 6, "≈": 6, "∆": 6, "«": 6, "»": 6, "…": 6, " ": 6, "À": 6, "Ã": 6, "Õ": 6, "Œ": 6, "œ": 6, "–": 6, "—": 6, "“": 6, "”": 6, "‘": 6, "’": 6, "÷": 6, "◊": 6, "ÿ": 6, "Ÿ": 6, "⁄": 6, "€": 6, "‹": 6, "›": 6, "ﬁ": 6, "ﬂ": 6, "‡": 12, "·": 12, "‚": 12, "„": 12, "‰": 12, "Â": 12, "Ê": 12, "Á": 12, "Ë": 12, "È": 12, "Í": 12, "Î": 12, "Ï": 12, "Ì": 12, "Ó": 12, "Ô": 12, "": 12, "Ò": 12, "Ú": 12, "Û": 12, "Ù": 12, "ı": 12, "ˆ": 12, "˜": 12, "¯": 12, "˘": 12, "˙": 12, "˚": 12, "¸": 12, "˝": 10, "˛": 11, "ˇ": 10 };

            //This isn't quite accurate:
            terminalStringLength = function (string: string) {
                let length = 0;
                let last_was_japanese: boolean = false;
                for (let i = 0; i < string.length; i += 1)
                {
                    let c = string[i];
                    //count ASCII-7 characters as half:
                    if (last_was_japanese && /^[0123456789]$/.test(c)) //treat numbers as fullwidth, but only if last was japanese
                    {
                        length += 1.0;
                        last_was_japanese = true; //carryover
                    }
                    else if (/^[\x00-\x7F]*$/.test(c) || c === "‾")
                    {
                        if (c === "$" && i + 1 < string.length)
                        {
                            //count these as full:
                            let nc = string[i + 1];
                            if (nc === 'b' || nc === 'B' || nc === 'i' || nc === 'I' || nc === 'u' || nc === 'U')
                            {
                                length += 2.0;
                                i += 1;
                                continue;
                            }
                            else if ((nc === 'c' || nc === 'C') && i + 2 < string.length)
                            {
                                length += 3.0;
                                i += 2;
                                continue;
                            }
                        }
                        if (c in osaka_character_widths)
                        {
                            length += osaka_character_widths[c] / 12.0;
                        }
                        else
                        {
                            length += 0.5; //approximation
                        }
                        last_was_japanese = false;
                    }
                    else
                    {
                        length += 1.0;
                        last_was_japanese = true;
                    }
                }
                return length;
            }
        }
        //for (let line of storage.level_text.get(level_id)?.split(/\n|\r|(?=#)/))
        let level_text = "";
        if (storage.level_text.has(level_id))
        {
            level_text = storage.level_text.get(level_id);
        }
        let last_logon_screen = undefined;
        let last_terminal_started = -1;
        let last_terminal_reached_end = -1;
        for (let line of level_text.split(/\n|\r/))
        {
            //console.log("line = \"" + line + "\");
            //console.log("terminal_index = " + printableForm(parse_state.terminal_index));
            let skip_line = false;
            if (line.length > 0)
            {
                if (line[0] === ';') //comment
                {
                    skip_line = true;
                    continue;
                }
                else if (line.startsWith("#"))
                {
                    let skip_line = true;
                    let line_uppercase = line.toUpperCase();
                    let line_array = line_uppercase.split(" ");
                    let override_skipping_blank_line = false;
                    if (line_uppercase.startsWith("#TERMINAL"))
                    {
                        //console.log("create terminal");
                        //New terminal:
                        parse_state = new TerminalParseState();
                        let terminal = new Terminal();
                        level.terminals.push(terminal);
                        parse_state.terminal_index = level.terminals.length - 1;
                        parse_state.section_index = -1;
                        parse_state.screen_index = -1;
                        terminal.id = parseInt(line_array[1]);
                        //console.log("terminal_index = " + printableForm(parse_state.terminal_index));
                    }
                    else if (line_uppercase.startsWith("#ENDTERMINAL"))
                    {
                        //Do we have to do anything?
                        //I suppose we'll close out the current terminal.
                        //parse_state.id = -1;
                        //console.log("endterminal, clear out parse state");
                        parse_state = new TerminalParseState();
                    }
                    else if (line_uppercase.startsWith("#END"))
                    {
                        //section end, change
                        //parse_state.section_id = TerminalSection.UNKNOWN;
                        //section end
                        let saved_terminal_index = parse_state.terminal_index;
                        parse_state = new TerminalParseState();
                        parse_state.terminal_index = saved_terminal_index;
                    }
                    else if (line_uppercase.startsWith("#SUCCESS") || line_uppercase.startsWith("#FAILURE") || line_uppercase.startsWith("#UNFINISHED") || line_uppercase.startsWith("#FINISHED") || line_uppercase.startsWith("#BRIEFING"))
                    {
                        //Section change:
                        let saved_terminal_index = parse_state.terminal_index



                        let section = undefined;
                        if (parse_state.section_index != -1 && level.terminals[parse_state.terminal_index].sections[parse_state.section_index].section_type === TerminalSectionType.UNKNOWN)
                        {
                            section = level.terminals[parse_state.terminal_index].sections[parse_state.section_index];
                            parse_state.screen_index = -1;
                        }
                        else
                        {
                            parse_state = new TerminalParseState();
                            parse_state.terminal_index = saved_terminal_index;
                            section = new TerminalSection();
                            //console.log("terminal_index = " + printableForm(parse_state.terminal_index));
                            level.terminals[parse_state.terminal_index].sections.push(section);
                            parse_state.section_index = level.terminals[parse_state.terminal_index].sections.length - 1;
                            parse_state.screen_index = -1;
                        }

                        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
                        {
                            if (parse_state.terminal_index === last_terminal_started && (!line_uppercase.startsWith("#UNFINISHED")) && parse_state.terminal_index !== last_terminal_reached_end)
                            {
                                //console.log("last_terminal_reached_end = " + String(last_terminal_reached_end));
                                //already had a section
                                //make logoff/logon screen:
                                //level.terminals[parse_state.terminal_index].sections[parse_state.section_index - 1].screens.push(last_logon_screen?.clone());
                                level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.push(last_logon_screen?.clone());
                            }

                            let screen = new TerminalScreen();
                            level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.push(screen);
                            parse_state.screen_index = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.length - 1;
                            screen.screen_layout_method = TerminalScreenLayoutMethod.INFORMATION_TEXT; //default
                            screen.margin_text = active_margin_text; //default

                        }
                        if (line_uppercase.startsWith("#SUCCESS"))
                        {
                            section.section_type = TerminalSectionType.SUCCESS;
                        }
                        else if (line_uppercase.startsWith("#FAILURE"))
                        {
                            section.section_type = TerminalSectionType.FAILURE;
                        }
                        else if (line_uppercase.startsWith("#UNFINISHED"))
                        {
                            section.section_type = TerminalSectionType.UNFINISHED;
                        }
                        else if (line_uppercase.startsWith("#FINISHED"))
                        {
                            section.section_type = TerminalSectionType.FINISHED;
                        }
                        else if (line_uppercase.startsWith("#BRIEFING"))
                        {
                            //just treat as finished
                            section.section_type = TerminalSectionType.FINISHED;
                            if (parse_state.screen_index !== -1)
                            {
                                let screen = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens[parse_state.screen_index];
                                screen.screen_layout_method = TerminalScreenLayoutMethod.BRIEFING_TEXT;
                                screen.lines.push(""); //Briefings seem to have an implicit starting blank line? At least 00-9's does.
                                screen.margin_text = active_margin_text;
                            }
                            level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_destination = parseInt(line_array[1]);
                            level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_type = TerminalSectionTeleportType.LEVEL;
                        }
                        if (line_uppercase.startsWith("#SUCCESS") || line_uppercase.startsWith("#FAILURE") || line_uppercase.startsWith("#FINISHED") || line_uppercase.startsWith("#BRIEFING"))
                        {
                            last_terminal_reached_end = parse_state.terminal_index;
                        }
                        last_terminal_started = parse_state.terminal_index;
                    }
                    else if (line_uppercase.startsWith("#LOGON") || line_uppercase.startsWith("#LOGOFF") || line_uppercase.startsWith("#INFORMATION") || line_uppercase.startsWith("#PICT") || line_uppercase.startsWith("#CHECKPOINT"))
                    {
                        if (parse_state.section_index === -1)
                        {
                            let section = new TerminalSection();
                            level.terminals[parse_state.terminal_index].sections.push(section);
                            parse_state.section_index = level.terminals[parse_state.terminal_index].sections.length - 1;
                            parse_state.screen_index = -1;
                            //section.section_type = TerminalSectionType.UNKNOWN;
                        }
                        //Force new screen, change image, set to display mode log on:
                        //console.log("line = " + String(line))
                        //console.log("parse_state.terminal_index = " + String(parse_state.terminal_index) + " parse_state.section_index = " + String(parse_state.section_index));
                        let screen = undefined;
                        if (parse_state.screen_index !== -1)
                            screen = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens[parse_state.screen_index];
                        if (!screen || !TerminalScreenIsEmpty(screen))
                        {
                            screen = new TerminalScreen();
                            level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.push(screen);
                            parse_state.screen_index = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.length - 1;
                        }

                        //parse_state.checkpoint_id = -1;
                        //parse_state.picture_id = -1;
                        screen.screen_layout_method = TerminalScreenLayoutMethod.UNKNOWN;
                        if (line_uppercase.startsWith("#LOGON"))
                        {
                            screen.screen_layout_method = TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW;
                            screen.margin_text = logon_margin_text;

                            let picture_id: string = "";
                            if (__viewer_state.terminal_collection.type == TerminalCollectionType.M1)
                            {
                                picture_id = "logo";
                            }
                            if (line_array.length >= 2 && line_array[1].length > 0)
                            {
                                picture_id = line_array[1];
                            }
                            if (picture_id !== "")
                            {
                                screen.image_url = constructTerminalImageURL(media_base_url, picture_id, true);
                            }
                            last_logon_screen = screen;
                        }
                        else if (line_uppercase.startsWith("#LOGOFF"))
                        {
                            screen.screen_layout_method = TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW;
                            screen.margin_text = logoff_margin_text;

                            let picture_id = line_array[1];
                            screen.image_url = constructTerminalImageURL(media_base_url, picture_id, true);
                        }
                        else if (line_uppercase.startsWith("#INFORMATION"))
                        {
                            screen.screen_layout_method = TerminalScreenLayoutMethod.INFORMATION_TEXT;
                            screen.margin_text = active_margin_text;
                            override_skipping_blank_line = true;
                            last_terminal_started = parse_state.terminal_index;
                        }
                        else if (line_uppercase.startsWith("#PICT"))
                        {
                            screen.screen_layout_method = TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT; //default
                            screen.margin_text = active_margin_text;
                            if (line_array.length >= 3)
                            {
                                if (line_array[2] === "CENTER")
                                {
                                    screen.screen_layout_method = TerminalScreenLayoutMethod.SCREEN_IMAGE_CENTER;
                                }
                                else if (line_array[2] === "RIGHT")
                                {
                                    screen.screen_layout_method = TerminalScreenLayoutMethod.SCREEN_IMAGE_RIGHT_TEXT_LEFT;
                                }
                            }
                            let picture_id = line_array[1];
                            //Convert picture_id to URL:
                            //console.log("picture id = " + printableForm(picture_id) + "line = " + line_uppercase);
                            screen.image_url = constructTerminalImageURL(media_base_url, picture_id, true);
                        }
                        else if (line_uppercase.startsWith("#CHECKPOINT"))
                        {
                            screen.screen_layout_method = TerminalScreenLayoutMethod.CHECKPOINT_LEFT_TEXT_RIGHT;
                            screen.margin_text = active_margin_text;
                            screen.lines.push(""); //checkpoints seem to have an implicit starting blank line? At least 00-0's and 01-0's does.
                            //parse_state.checkpoint_id = parseInt(line_array[1]);
                            screen.checkpoint_id = parseInt(line_array[1]);
                            override_skipping_blank_line = true;
                            last_terminal_started = parse_state.terminal_index;

                            //11.2.1.1.png
                            //level_id.(terminal_id + 1).1.(checkpoint_number + 1).png
                            //console.log(String(__viewer_state.level) + " terminal #" + String(parse_state.terminal_index) + " checkpoint #" + String(screen.checkpoint_id));
                            //let picture_id = "checkpoints/" + leftPad(String(__viewer_state.level), 2, "0") + "." + String(parse_state.terminal_index + 1) + ".1." + String(screen.checkpoint_id + 1);
                            let picture_id = "checkpoints/" + leftPad(String(__viewer_state.level), 2, "0") + "-" + String(screen.checkpoint_id);
                            screen.image_url = constructTerminalImageURL(media_base_url, picture_id, true);
                        }

                    }
                    else if (line_uppercase.startsWith("#INTERLEVEL TELEPORT"))
                    {
                        //output note about it
                        level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_destination = parseInt(line_array[2])
                        level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_type = TerminalSectionTeleportType.LEVEL;
                    }
                    else if (line_uppercase.startsWith("#INTRALEVEL TELEPORT"))
                    {
                        //output note about it
                        level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_destination = parseInt(line_array[2]);
                        level.terminals[parse_state.terminal_index].sections[parse_state.section_index].teleport_type = TerminalSectionTeleportType.POLYGON;
                    }
                    else if (line_uppercase.startsWith("#SOUND"))
                    {
                        //probably should support this
                        let sound_id = parseInt(line_array[1]);
                        console.log("FIXME support sound (id " + printableForm(sound_id) + ")");
                    }
                    else if (line_uppercase.startsWith("#STATIC"))
                    {
                        //probably should support this
                        //james, why did you kill me?
                        console.log("FIXME support static")
                    }
                    else if (line_uppercase.startsWith("#TAG"))
                    {
                        //output note about it
                        level.terminals[parse_state.terminal_index].sections[parse_state.section_index].tag_activate.push(parseInt(line_array[1]));
                    }
                    else if (line_uppercase.startsWith("#MOVIE") || line_uppercase.startsWith("#TRACK") || line_uppercase.startsWith("#CAMERA"))
                    {
                        //Not processed:
                        console.log("FIXME support whatever " + line_uppercase + " is");
                    }
                    else
                    {
                        console.log("Unknown line " + line_uppercase);
                        skip_line = false;
                    }
                    if (skip_line) //is this correct?
                    {
                        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1 && !override_skipping_blank_line)
                        {
                            parse_state.ignore_next_blank_line = true;
                        }
                        continue;
                    }
                }
            }
            if (parse_state.ignore_next_blank_line)
            {
                parse_state.ignore_next_blank_line = false; //sometimes there isn't a blank line, so clear this out
                if (line.length === 0)
                    continue;
            }
            if (parse_state.terminal_index === -1 || parse_state.section_index === -1 || parse_state.screen_index === -1)
                continue;
            //Layout:
            //Also, don't count $ against the limit.
            let screen = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens[parse_state.screen_index];

            //This shows up in the Marathon 2 Demo, but it turns out our method is already correct.
            /*if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW && screen.lines.length > 0)
            {
                //they forgot to start a screen with a PICT

                //new screen:
                screen = new TerminalScreen();
                screen.screen_layout_method = TerminalScreenLayoutMethod.SCREEN_IMAGE_LEFT_TEXT_RIGHT;
                level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.push(screen);
                parse_state.screen_index = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.length - 1;
            }*/
            let image_dimensions = getTerminalImageDimensions(screen.image_url);
            //console.log("image_dimensions = " + printableForm(image_dimensions));

            let current_text_limit = text_limits_for_layout[screen.screen_layout_method];

            //let current_text_limit_characters = current_text_limit.characters;


            let using_image_width = Math.min(307, image_dimensions[0]); //ASSUMPTION: max image width is 307.
            //FIXME text type

            //FIXME change this when we figure out how exactly image sizing works
            if ("max image dimensions for terminals" in __viewer_state.scenario_data)
            {
                let max_image_dimensions = __viewer_state.scenario_data["max image dimensions for terminals"];
                using_image_width = Math.min(max_image_dimensions[0], using_image_width);
            }

            let character_width = 7;
            let current_text_limit_width = current_text_limit.characters * character_width;// (640 - 307);
            if (using_image_width > 0)
                current_text_limit_width = Math.min(current_text_limit_width, Math.max(24, 640 - 7 - using_image_width));
            //console.log("current_text_limit_width = " + String(current_text_limit_width));

            let additional_character_limit = 0; //for $ directives
            let building_line = "";
            let building_word = "";
            let have_added_at_least_one_line: boolean = false;
            let extra_holdoff = 0;
            let last_was_carryover: boolean = false;
            line = replaceTerminalPercentageFormatting(line); //we have to do this twice, kind of bad
            // console.log("line = " + line);
            for (let i = 0; i < line.length; i += 1)
            {
                let c = line[i];
                if (c === "$" && i + 1 < line.length)
                {
                    let nc = line[i + 1];
                    if (nc === 'b' || nc === 'B' || nc === 'i' || nc === 'I' || nc === 'u' || nc === 'U')
                    {
                        //i += 1;
                        extra_holdoff += 1;
                        additional_character_limit += 2;
                        //continue;
                    }
                    else if ((nc === 'c' || nc === 'C') && i + 2 < line.length)
                    {
                        //i += 2;
                        extra_holdoff += 2;
                        additional_character_limit += 3;
                        //continue;
                    }
                }
                if (c === ' ' || !/^[\x00-\x7F]+$/.test(c)) //treat characters outside of ASCII-7 one character at a time (i.e., Japanese)
                {
                    //console.log("adding word \"" + building_word + "\" (" + String(building_word.length) + ") on line " + screen.lines.length);
                    //Don't add the initial space, unless the character after it is also a space:
                    if (building_word.length !== 0 || (i + 1 < line.length && line[i + 1] === ' ') || building_line.length > 0)
                    {
                        building_line += building_word + c;
                        building_word = "";
                    }
                    else
                    {
                        building_word += c;
                    }
                }
                else
                {
                    building_word += c;
                }
                //building_line += c;
                /*if (parse_state.terminal_index === 1)
                    console.log("building_line.length = " + String(building_line.length) + ", building_word.length = " + String(building_word.length) + " additional_character_limit = " + String(additional_character_limit) + ", current_text_limit.characters = " + String(current_text_limit.characters));*/
                if (extra_holdoff > 0)
                {
                    extra_holdoff -= 1;
                }
                //if (terminalStringLength(building_line) + terminalStringLength(building_word) - additional_character_limit > current_text_limit.characters && extra_holdoff === 0)
                /* if (false && building_line.includes("~~~~~&>"))
                {
                    console.log("tsl(building_line) = " + terminalStringLength(building_line) + " tsl(building_word = " + terminalStringLength(building_word) + " additional_character_limit = " + additional_character_limit + " character_width = " + character_width + " current_text_limit_width = " + current_text_limit_width + " extra_holdoff = " + extra_holdoff);
                }*/
                if ((terminalStringLength(building_line) + terminalStringLength(building_word) - additional_character_limit) * character_width > current_text_limit_width && extra_holdoff === 0)
                {
                    //console.log("wrapping line = \"" + building_line + "\" (" + String(terminalStringLength(building_line)) + "), word = \"" + building_word + "\" (" + String(terminalStringLength(building_word)) + ") additional_character_limit = " + additional_character_limit + " limit = " + current_text_limit.characters);
                    //FIXME do word-wrapping properly
                    //this is just on the character:
                    if (building_line.length === 0 || last_was_carryover || (in_base_game_japanese && terminalStringLength(building_line) < 10)) //not sure about checking against in_base_game_japanese, might be a hack
                    {
                        //if (terminalStringLength(building_word) - additional_character_limit > current_text_limit.characters)
                        if ((terminalStringLength(building_word) - additional_character_limit) * character_width > current_text_limit_width)
                        {
                            //console.log("forcing hard wrap");
                            let ending_index = building_word.length - 1;//current_text_limit.characters + additional_character_limit;
                            //FIXME do we need to worry about $? I think they should be fine?
                            //logic:
                            //if they're ending the line, they'll add to additional_character_limit and thus not trigger a wrap
                            //if they're not ending the line, we're adding a character one at a time, so only that last character will be wrapped, and it won't be part of the $ control characters

                            //for oddities, see the ending dash at M∞J-01-00 on line 君の使命は、前艦長の指令に服従しているエンフォー
                            let ending_character = building_word[ending_index];
                            if (/[々〻ヽヾゝゞ。、」』）】〉》〕っッゃゅょァィゥェォヮヵヶ]/.test(ending_character))
                            {
                                //console.log("borrowing characters");
                                //this has weirdness with ー:
                                ending_index -= 1;
                            }
                            if (/[ー〜‐–]/.test(ending_character)) //FIXME is this correct?
                            {
                                //console.log("second borrow");
                                let second_ending = building_word[ending_index];
                                ending_index -= 1;
                                if (/[っッゃゅょァィゥェォヮヵヶ]/g.test(second_ending))
                                {
                                    //console.log("third borrow");
                                    ending_index -= 1;
                                }
                            }

                            building_line += building_word.substr(0, ending_index);
                            building_word = building_word.substr(ending_index);
                            //console.log("building_word is now " + building_word);
                        }
                        else
                        {
                            building_line += building_word;
                            building_word = "";
                        }
                        last_was_carryover = false;
                    }
                    let new_line = "";
                    //FIXME use Intl.Segmenter?
                    if (false && building_line.length > 2 && building_line[building_line.length - 1] === "ー" && __viewer_state.terminal_collection.type !== TerminalCollectionType.M1)
                    {
                        //Splitting long vowel support. M1 doesn't support this. (see: M1J-01-00)
                        //Does Infinity? Need to test.
                        //Go back:
                        let extra_end_index = building_line.length - 1;
                        let extra_start_index = building_line.length - 2;
                        if (/[\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u308E\u30A1\u30A3\u30A5\u30A7\u30A9\u30C3\u30E3\u30E5\u30E7\u30EE\u30F5\u30F6]/g.test(building_line[extra_start_index]))
                        {
                            extra_start_index -= 1;
                        }
                        new_line = building_line.substring(extra_start_index, extra_end_index + 1);
                        building_line = building_line.substring(0, extra_start_index);
                        last_was_carryover = true;
                        //console.log(String(i) + "-" + c + " new_line = \"" + new_line + "\" building_line = \"" + building_line + "\"")
                    }
                    //console.log("building_line.length = " + building_line.length + " line.length = " + line.length + " i = " + String(i));
                    //FIXME this test is extremely approximate and possibly incorrect:
                    if (building_word.length === 0 && building_line.length > 0 && i + 1 < line.length && /[々〻ヽヾゝゞ。、」』）】〉》〕っッゃゅょァィゥェォヮヵヶ]/.test(line[i + 1])) //missing ー〜‐–
                    {
                        //console.log("test passed");
                        //Absolute rule: a new line cannot start with 。. Pull the last character:
                        new_line = building_line.substring(building_line.length - 1);
                        building_line = building_line.substring(0, building_line.length - 1);
                        last_was_carryover = true;
                    }
                    //console.log("adding line \"" + building_line + "\"");
                    //console.log("building_line = \"" + building_line + "\" building_word = \"" + building_word + "\"");
                    //console.log("secondary method adding line \"" + building_line + "\"")
                    screen.lines.push(building_line);
                    have_added_at_least_one_line = true;
                    building_line = new_line;
                    additional_character_limit = 0;
                    /*if (building_word.length >= 2 && building_word[building_word.length - 1] === ' ')
                    {
                        building_word = building_word.substring(0, -1);
                    }*/
                    if (i + 1 < line.length && building_word.length === 0) //skip the newline space
                    {
                        let nc = line[i + 1];
                        if (nc === ' ')
                        {
                            i += 1;
                        }
                    }
                }
                /*if (false && screen.lines.length >= current_text_limit.lines && __viewer_state.settings.split_screens_due_to_line_limits)
                {
                    //Former pagination code; we'll instead split it up afterwards.
                    let new_lines = [];
                    if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
                    {
                        //M1 includes the last X lines in... certain circumstances? Needs more investigation.
                        //new_lines = screen.lines.slice(-7);
                    }
                    //Make a new screen.
                    let new_screen = screen.clone();
                    new_screen.lines = new_lines;
                    new_screen.line_comments = [];
                    level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.push(new_screen);
                    parse_state.screen_index = level.terminals[parse_state.terminal_index].sections[parse_state.section_index].screens.length - 1;
                    screen = new_screen;
                }*/
            }
            if (building_line.length > 0 || building_word.length > 0 || !have_added_at_least_one_line)
            {
                building_line += building_word;
                //console.log("adding line " + building_line)
                building_word = "";
                screen.lines.push(building_line);
                //console.log("adding line \"" + building_line + "\"");
                have_added_at_least_one_line = true;
                building_line = "";
                additional_character_limit = 0;
            }
            //console.log("screen[" + parse_state.screen_index + "].lines = " + printableForm(screen.lines));
        }

        if (__viewer_state.settings.split_screens_due_to_line_limits)
        {
            //Pagination code for screens that have too much text.
            //Method:
            //Second through n-1 terminals get the last line from the previous page.
            //Last terminal gets as much text as it takes, up to the point where the new text fills the limit. I think.
            for (let terminal of level.terminals)
            {
                for (let section of terminal.sections)
                {
                    let new_screens = [];
                    let old_screens = section.screens;
                    for (let i = 0; i < old_screens.length; i += 1)
                    {
                        let old_screen = old_screens[i];
                        let text_limit = text_limits_for_layout[old_screen.screen_layout_method];
                        if (old_screen.lines.length <= text_limit.lines)
                        {
                            //don't need to split this up
                            new_screens.push(old_screen);
                            continue;
                        }

                        let parse_state = new TerminalParseState();
                        //console.log("time to split up!");
                        let current_line_index = 0;
                        while (current_line_index < old_screen.lines.length && new_screens.length < 100)
                        {
                            let new_screen = old_screen.clone();

                            let start = 0, end = 0;

                            if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1 && text_limit.lines !== 1)
                            {
                                start = 0;
                                if (current_line_index > 0)
                                {
                                    start = current_line_index - 1;
                                }
                                end = start + text_limit.lines;
                                if (end > old_screen.lines.length)
                                {
                                    let lines_left = old_screen.lines.length - current_line_index + 1;
                                    start = current_line_index - (text_limit.lines - lines_left);
                                }
                            }
                            else
                            {
                                //dunno
                                //FIXME verify this
                                start = current_line_index;
                                end = start + text_limit.lines;
                            }

                            new_screen.lines = old_screen.lines.slice(start, end);

                            //Color/italics/etc continuity across paginated screens:
                            if (new_screen.lines.length > 0)
                                new_screen.lines[0] = outputCodesToAchieveParseState(parse_state) + new_screen.lines[0];
                            //console.log("new screens lines is " + new_screen.lines.length);
                            new_screens.push(new_screen);

                            calculateTerminalLineFormatting(new_screen.lines, parse_state); //for continuity
                            //current_line_index += text_limit.lines;
                            current_line_index = start + text_limit.lines;
                            //console.log("start = " + String(start) + " end = " + String(end) + " current_line_index = " + String(current_line_index) + " text_limit.lines = " + String(text_limit.lines) + " old_screen.lines.length = " + String(old_screen.lines.length));
                        }
                    }
                    section.screens = new_screens;
                }
            }
        }
        if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        {
            //Verify there's a logoff screen for login:
            //(Either the M2 Preview or Demo has a terminal without a logoff screen, probably due to new terminal code and lack of time.)
            for (let terminal of level.terminals)
            {
                let has_delayed_logon = false;
                let logon_screen: TerminalScreen | undefined = undefined;
                let type_map = new Map<TerminalSectionType, boolean>();
                for (let section of terminal.sections)
                {
                    type_map.set(section.section_type, true);
                }
                for (let section of terminal.sections)
                {
                    let has_logon = false;
                    let has_logoff = false;
                    for (let screen of section.screens)
                    {
                        if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_ON_IMAGE_ABOVE_TEXT_BELOW)
                        {
                            has_logon = true;
                            logon_screen = screen;
                        }
                        else if (screen.screen_layout_method === TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW)
                        {
                            has_logoff = true;
                        }
                    }
                    if ((has_logon || has_delayed_logon) && !has_logoff && logon_screen)
                    {
                        if (section.section_type === TerminalSectionType.FAILURE || section.section_type === TerminalSectionType.SUCCESS)
                        {
                            //Delay it for finished:
                            if (type_map.has(TerminalSectionType.FINISHED))
                            {
                                has_delayed_logon = true;
                                continue;
                            }
                        }
                        let new_screen = logon_screen.clone();
                        new_screen.screen_layout_method = TerminalScreenLayoutMethod.LOG_OFF_IMAGE_ABOVE_TEXT_BELOW;
                        new_screen.margin_text.header_left_text = logoff_margin_text.header_left_text;
                        section.screens.push(new_screen);
                    }
                }
            }
        }
        //Layout:
        constructLevelHTML(level, container);
    }
    else if (__viewer_state.terminal_collection.type === TerminalCollectionType.PID)
    {
        PIDDisplayLevel(level_id, container);
    	//container
    }


    {
        let title_container = document.createElement("div");
        title_container.classList.add("terminal-header");
        supercontainer.appendChild(title_container);



        let left_arrow = document.createElement("div");
        let svg_namespace = "http://www.w3.org/2000/svg";

        let reverse_index_level_id = __viewer_state.terminal_collection.reverse_level_indices.get(level_id);

        {
            //The arrow we want isn't on phones, so make it ourselves in SVG:
            let left_arrow_svg = document.createElementNS(svg_namespace, "svg");
            left_arrow_svg.setAttribute("viewBox", "0 0 1 1");
            left_arrow_svg.setAttribute("width", String(24));
            left_arrow_svg.setAttribute("height", String(24));
            left_arrow.appendChild(left_arrow_svg);
            let polygon_element = document.createElementNS(svg_namespace, "polygon");
            polygon_element.setAttribute("fill", "currentColor");
            polygon_element.setAttribute("points", "1.0,0.0 1.0,1.0 0,0.5");
            left_arrow_svg.appendChild(polygon_element);

            //left_arrow.innerHTML = "&larr;";
            //left_arrow.innerHTML = "&#x25C0;"; //not visible on iOS
            if (reverse_index_level_id > 0)
            {
                left_arrow.addEventListener("click", function () { loadLevelByIndexDelta(-1); });
                left_arrow.classList.add("clickable");
            }
            else
            {
                left_arrow.style.opacity = 0;
            }
            left_arrow.classList.add("header-arrow");
        }
        title_container.appendChild(left_arrow);


        let title_element = document.createElement("div");
        title_element.textContent = level_name;
        title_element.style.textAlign = "center";
        title_element.style.alignContent = "center"; //vertical
        title_element.style.flexGrow = "1"; //lots of clicking
        if ("title color" in __viewer_state.scenario_data)
        {
            title_element.style.color = __viewer_state.scenario_data["title color"]
        }
        title_container.appendChild(title_element);

        title_element.addEventListener("click", function () { headerClicked();  })
        title_element.classList.add("clickable");

        let right_arrow = document.createElement("div");
        //if (level_id + 1 < __viewer_state.terminal_collection.level_names.size)

        {

            let right_arrow_svg = document.createElementNS(svg_namespace, "svg");
            right_arrow_svg.setAttribute("viewBox", "0 0 1 1");
            right_arrow_svg.setAttribute("width", String(24));
            right_arrow_svg.setAttribute("height", String(24));
            right_arrow.appendChild(right_arrow_svg);
            let polygon_element = document.createElementNS(svg_namespace, "polygon");
            polygon_element.setAttribute("fill", "currentColor");
            polygon_element.setAttribute("points", "0.0,0.0 0.0,1.0 1.0,0.5");
            right_arrow_svg.appendChild(polygon_element);

            //right_arrow.innerHTML = "&rarr;";
            //right_arrow.innerHTML = "&#x25B6;";

            if (reverse_index_level_id + 1 < __viewer_state.terminal_collection.level_indices.length)
            {
                right_arrow.classList.add("clickable");
                right_arrow.addEventListener("click", function () { loadLevelByIndexDelta(1); });
            }
            else
            {
                right_arrow.style.opacity = 0;
            }
            right_arrow.classList.add("header-arrow");
        }
        title_container.appendChild(right_arrow);
    }

    //Clear out previous and finalize:
    terminal_display_element.replaceChildren(terminal_display_element_fragment);
    container.focus();
    terminal_display_element.classList.value = "terminal_display"; //clear classes

    if (__viewer_state.settings.render_native_xbla)
        terminal_display_element.classList.add("xbla_diplay_mode");
    else if (TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
        terminal_display_element.classList.add("base_game_display_mode");
    if (__viewer_state.terminal_collection.type === TerminalCollectionType.M1)
        terminal_display_element.classList.add("m1_display_mode");
    if (__viewer_state.terminal_collection.language === "Japanese" && TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
        terminal_display_element.classList.add("base_japanese_display_mode");
    if ("custom display mode" in __viewer_state.scenario_data)
        terminal_display_element.classList.add(__viewer_state.scenario_data["custom display mode"]);


    //Old finalize:
    //terminal_display_element?.appendChild(terminal_display_element_fragment);

    //Resize text that takes up too much space:
    //(looking at you, German)
    //Turned this off because it kills performance in Chromium and there isn't much point. Easier to just let the terminals automatically extend their height.
    if (false && __viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
    {
        let rescaleInnerElementToFit = function(resizing_element, target_height, base_size)
        {
            //console.log("rescaleInnerElementToFit(" + printableForm(resizing_element) + " target_height = " + printableForm(target_height) + " base_size = " + printableForm(base_size));
            //Doesn't work in Firefox, which automatically enforces a font size limit.
            //(Scale gets past that limit!)
            let use_scale_hack: boolean = false;
            //console.log("resizing_element.scrollHeight = " + resizing_element.scrollHeight + " target_height = " + target_height);
            while (resizing_element.scrollHeight > target_height && base_size > 9)
            {
                //getBoundingClientRect().height? something else
                base_size -= 0.1;
                //console.log("base_size = " + base_size);
                let previous_height = resizing_element.scrollHeight;
                resizing_element.style.fontSize = String(base_size) + "px";
                /*if (use_scale_hack)
                {
                    terminal_text.style.fontSizeAdjust = String(12.0 / base_size * 0.4);
                    terminal_text.style.lineHeight = String(base_size) + "px";
                }
                else
                {
                    terminal_text.style.fontSize = String(base_size) + "px";
                }*/
                let current_height = resizing_element.scrollHeight;
                if (previous_height === current_height)
                {
                    console.log("using scaling hack instead");
                    resizing_element.style.fontSize = "";
                    use_scale_hack = true;
                    break;
                }
            }
            //console.log("baseSize = " + base_size);
            //console.log("base_size = " + String(base_size));
            if (use_scale_hack && false)
            {
                /*let scale = 1.0;
                let iterations = 0;
                while (terminal_text.scrollHeight > target_height && base_size > 0.5 && iterations < 50)
                {
                    iterations += 10;
                    scale *= 0.95;
                    let previous_height = terminal_text.scrollHeight;
                    terminal_text.style.fontSizeAdjust = String(scale);
                    let current_height = terminal_text.scrollHeight;
                    if (previous_height === current_height)
                    {
                        terminal_text.style.fontSize = "";
                        use_scale_hack = true;
                    }
                }*/
            }
            else if (use_scale_hack && true)
            {
                //Use fun scale hack attempt!
                resizing_element.style.transformOrigin = "top left";
                let current_height = resizing_element.scrollHeight;
                let threshold = 3;
                let breakout = 0;
                let base_width = resizing_element.scrollWidth;
                //let parent_width = terminal_text.parentElement?.scrollWidth;
                let current_width = base_width;
                while ((Math.abs(current_height - target_height) > threshold || Math.abs(current_width - base_width) > threshold) && breakout < 50)
                {
                    breakout += 1;
                    let scale = target_height / current_height;
                    scale = Math.max(Math.min(scale, 1.0), 0.5);
                    resizing_element.style.scale = String(scale);
                    let width_hack:number = Math.round((1.0 / scale) * 99.0);
                    //let width_hack:number = ((base_width * scale) / parent_width) * 99.0; //not correct, FIXME
                    resizing_element.style.minWidth = String(width_hack) + "%";
                    current_height = resizing_element.scrollHeight;
                    current_width = resizing_element.scrollWidth;
                }
            }
            else if (use_scale_hack)
            {
                let current_height = resizing_element.scrollHeight;
                if (current_height > target_height)
                {
                    let scale = target_height / current_height;
                    scale = Math.max(Math.min(scale, 1.0), 0.5);
                    resizing_element.style.scale = String(scale);
                }
            }
        }

        for (let raw_image_container of document.getElementsByClassName("raw_image_container"))
        {
            let image = raw_image_container.querySelector("img");
            let text_element: HTMLElement = raw_image_container.getElementsByClassName("raw_image_text_overlay")[0] as HTMLElement;
            //Firefox will return a different image.height than what we set. Possibly affected by CSS transformations and zoom?
            //It's possible that only firefox that does this; other browsers might return the original value set?
            //Anyways, just query our image dimension store to get the true value, since there doesn't seem to be a way to get the original value we set to height.
            //(I don't know why this happens)
            let image_dimensions = getTerminalImageDimensions(new URL(image.src));
            let image_height = image_dimensions[1];
            //console.log("image height = " + image_height);
            //let target_height = image_height * 0.95 - parseInt(text_element.style.top.replace("px", ""));
            let target_height = image_height * 0.95 - parseInt(text_element.style.top.replace("px", ""));
            //console.log("target_height = " + target_height);
            rescaleInnerElementToFit(text_element, target_height, 18);

            //Now that that's done, extend our outer container so it fits both inner elements:
            //let minimum_height:number = Math.max(image.height, text_element.scrollHeight + parseInt(text_element.style.top.replace("px", "")));
            //raw_image_container.style.minHeight = String(minimum_height) + "px";
        }

        for (let terminal_text_outsider_container of document.getElementsByClassName("terminal-screen-content-child-text"))
        {
            let resizing_element:HTMLElement = <HTMLElement>terminal_text_outsider_container.children[0];
            let target_height = __screen_scaling * (320 - 18 - 18 - 9 - 9 - 3 + 1); //height tested against aye mak sicur's terminals, hence + 1
            let font_size = 12;
            if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA && __viewer_state.settings.render_native_xbla)
            {
                target_height += 46;
                font_size = 10;
            }

            rescaleInnerElementToFit(resizing_element, target_height, font_size * 2.0);
        }
    }


    if (true)
    {
        //hack to align all PID conversations:
        //(this is much easier than like, doing layout properly. hey, those terminal headers are 100% width!)
        let conversation_containers = container.getElementsByClassName("pid-conversation-container");
        let max_width = 0;
        for (let container of conversation_containers)
        {
            let rect = container.getBoundingClientRect();
            //console.log("wrect: " + printableForm(rect));
            let width = rect.width;
            if (width > max_width)
                max_width = width;
        }
        //console.log("max width = " + String(max_width));
        for (let container of conversation_containers)
        {
            container.style.width = String(Math.ceil(max_width)) + "px";
        }
    }

    //terminal-info terminal-info-subtitle
    /*for (class_name of ["terminal-info", "terminal-info-subtitle"])
    {
        for (element of document.getElementsByClassName(class_name))
        {
            element.style.setProperty("--terminal-header-height", terminal_header_height);
            element.style.top = element.style.top;
        }
    }*/
    //Set --terminal-scale-factor:
    //updateTerminalScaleFactor();
    //Scroll to target_terminal_id:

    /*if (target_terminal_id !== -1)
    {
        if (window.innerWidth >= __mobile_mode_switch_width)
        {
            document.getElementById("terminal_display")?.scrollTo(0, 0);
        }
        else
        {
            document.getElementById("terminal_display")?.scrollIntoView();
        }
    }*/

    //safari scroll hack:
    /*if (window.innerWidth < __mobile_mode_switch_width)
    {
        setTimeout(function() {
            window.scrollTo(0, previous_page_position);}, 100);
    }*/
    updateLeftSidebar();
}

async function loadLevel(scenario:string, version:string, language:string, level_index:number, terminal_index:number, terminal_section_index:number = 0)
{
    //console.log("Switching to scenario " + scenario + " of version " + version + " of language " + language + " in level " + level_index);
    //Fetch all the relevant XML files - translated strings, level filenames:
    //__viewer_state.current_scenario_data = __scenarios_old.get(scenario);


    let scenario_info = __scenarios_info.get(scenario);
    if (version.length === 0 && scenario_info.default_version)
    {
        version = scenario_info.default_version;
    }
    if (version.length === 0 && scenario_info.versions && scenario_info.versions.size > 0)
    {
        //first one we find:
        for (let [key, value] of scenario_info.versions)
        {
            if (version === "" || parseFloat(version) < parseFloat(key))
                version = key;
        }
    }

    let scenario_languages:ScenarioLanguages = __scenarios_info.get(scenario)?.versions.get(version)
    if (scenario_languages && !scenario_languages.languages.has(language))
    {
        if (scenario_languages.languages.has("English"))
            language = "English";
        else if (!scenario_languages.languages.has("path"))
            language = scenario_languages.languages.keys().next().value;
    }

    let base_url = getBaseURLOfScenario(scenario, version, language); //__scenarios_base_urls.get(scenario);
    //console.log("base_url = " + printableForm(base_url));

    if (__viewer_state.terminal_collection.name !== scenario || __viewer_state.terminal_collection.version !== version || __viewer_state.terminal_collection.language !== language)
    {
        //Fetch new scenario data:
        __viewer_state.scenario_data = [];
        if (!scenario_info) return;

        //console.log("__scenarios_info = " + printableForm(__scenarios_info));
        //console.log("scenario_info = " + printableForm(scenario_info));
        let target_url = new URL(base_url);
        let json_file_path = "index.json";
        /*if (scenario_info.versions.size > 0)
        {
            json_file_path = scenario_info.versions.get(version);
        }*/

        if (json_file_path.length === 0)
            json_file_path = "index.json";
        target_url.pathname += json_file_path;
        //console.log("target_url.pathname = " + target_url.pathname);

        // console.log("loading " + printableForm(target_url));
        let index_response = await fetch(target_url, { priority:"high" });

        __viewer_state.scenario_data = await index_response.json();
        // console.log("loaded");
    }



    let should_reload_terminals = false;
    let preserve_storage = false;
    if (language !== __viewer_state.terminal_collection.language || scenario !== __viewer_state.terminal_collection.name || version !== __viewer_state.terminal_collection.version)
    {
        should_reload_terminals = true;
    }
    else if (TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type) && scenario === __viewer_state.terminal_collection.name)
    {
        preserve_storage = true;
    }

    let previous_storage = __viewer_state.terminal_collection.storage;
    //console.log("source_data = " + printableForm(source_data));
    __viewer_state.terminal_collection = new TerminalCollection();
    __viewer_state.terminal_collection.name = scenario;
    __viewer_state.terminal_collection.version = version;
    __viewer_state.terminal_collection.language = language;
    //__viewer_state.scenario_data = __viewer_state.scenario_data;
    if (preserve_storage)
    {
        __viewer_state.terminal_collection.storage = previous_storage;
    }
    __viewer_state.time_simulation = 100 + randomRangei(0, 30);

    /*if (true)
    {
        for (let level_name of source_data["level names"])
        {
            __viewer_state.terminal_collection.level_names.push(level_name);
        }
    }
    else
    {
        //Levels_00
    }*/


    if ("level filenames" in __viewer_state.scenario_data)
    {
        for (let [level_i, level_filename] of Object.entries(__viewer_state.scenario_data["level filenames"]))
        {
            __viewer_state.terminal_collection.levels_with_pages.set(parseInt(level_i), true);
        }
    }

    if ("level media" in __viewer_state.scenario_data)
    {
        for (let [level_i, picture] of Object.entries(__viewer_state.scenario_data["level media"]))
        {
            __viewer_state.terminal_collection.levels_with_pages.set(parseInt(level_i), true);
        }
    }
    if ("level sounds" in __viewer_state.scenario_data)
    {
        for (let [level_i, picture] of Object.entries(__viewer_state.scenario_data["level sounds"]))
        {
            __viewer_state.terminal_collection.levels_with_pages.set(parseInt(level_i), true);
        }
    }


    let string_type = __viewer_state.scenario_data["type"];
    if (string_type === "M1")
        __viewer_state.terminal_collection.type = TerminalCollectionType.M1;
    else if (string_type === "M2")
        __viewer_state.terminal_collection.type = TerminalCollectionType.M2;
    else if (string_type === "MDXBLA")
        __viewer_state.terminal_collection.type = TerminalCollectionType.MDXBLA;
    else if (string_type === "PID")
        __viewer_state.terminal_collection.type = TerminalCollectionType.PID;




    if ("levels that aren't really levels" in __viewer_state.scenario_data)
    {
        for (let level_id of __viewer_state.scenario_data["levels that aren't really levels"])
        {
            __viewer_state.terminal_collection.levels_that_are_not_really_levels.set(level_id, true);
        }
    }

    /*if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
    {
        __viewer_state.settings.render_native_xbla = true;
    }
    else
    {
        __viewer_state.settings.render_native_xbla = false;
    }*/

    if (__viewer_state.terminal_collection.type === TerminalCollectionType.MDXBLA)
    {
        __viewer_state.terminal_collection.storage = new StorageMDXBLA();
        let terminals:StorageMDXBLA = <StorageMDXBLA>__viewer_state.terminal_collection.storage;

        if (false)
        {
            //Back to loading a level one at a time:
            //Or not. Disabled.
            let level_filename = __viewer_state.scenario_data["level filenames"][level_index];
            let level_url = new URL(language_url);
            level_url.pathname += level_filename;
            //console.log("Requesting level URL " + printableForm(level_url));
            let level_file_response_promise = fetch(level_url, { priority:"high" });


            let strings_url = new URL(language_url);
            strings_url.pathname += __viewer_state.scenario_data["translated strings filename"];
            //console.log("Requesting strings URL " + printableForm(strings_url));
            let strings_xml_response_promise = fetch(strings_url, { priority:"high" });

            let level_file_response = await level_file_response_promise;
            let strings_xml_response = await strings_xml_response_promise;
            let level_file_text = await level_file_response.text();
            let strings_xml_text = await strings_xml_response.text();

            let dom_parser = new DOMParser();
            let level_xml = dom_parser.parseFromString(level_file_text, "application/xml");

            terminals.levels_xml.set(level_index, level_xml.documentElement);
            terminals.strings_xml = dom_parser.parseFromString(strings_xml_text, "application/xml").documentElement;

        }
        else if (true)
        {
            //Firefox and chromium don't like loading 29 files all at once, and give network errors for whatever reason, even on localhost.
            //You'd think HTTP/3 would have made that not a problem...
            //Anyways, we've unified the strings.xml and level XMLs into one super-XML using xmllint. We then treat this as a bunch of individual files, as we did before.
            //For now, all languages are kept separate. Each language is about 50KB compressed, and 498KB combined, so might as well only load one at a time.
            //In theory, we could shuffle things around and only load the text each level needs, one at a time.
            //But, again, an entire language is 50KB over the wire. Might as well load it all and use the original format the 360 version used.
            /*
            Exact conversion process:
            command:    xmllint --xinclude --output final.xml $1

            Example conversion XML:
            <?xml version="1.0" encoding="UTF-8"?>
            <root xmlns:xi="http://www.w3.org/2001/XInclude">
                <file source="strings.xml">
                    <xi:include href="strings.xml"/>
                </file>
                <file source="T00.xml">
                    <xi:include href="T00.xml"/>
                </file>
            </root>

            (plus all the other files)
            */
            //console.log("language = " + language);
            let language_data = __viewer_state.scenario_data["languages"][language];
            let language_url = new URL(base_url, window.location.href);
            language_url.pathname += language_data["location path"];
            let language_xml_response = await fetch(language_url, {});
            let language_xml_text = await language_xml_response.text();

            let dom_parser = new DOMParser();
            let language_xml = dom_parser.parseFromString(language_xml_text, "application/xml");
            let error_node = language_xml.querySelector("parsererror");
            if (error_node)
            {
                console.log("Error while parsing xml: " + printableForm(error_node));
                return;
            }

            //Convert level filenames into inverse lookup:
            let level_filename_lookup:Map<string, number> = new Map<string,number>();
            for (let level_i = 0; level_i < __viewer_state.scenario_data["level filenames"].length; level_i += 1)
            {
                let level_filename = __viewer_state.scenario_data["level filenames"][level_i];
                //console.log("level_filename = " + level_filename);
                level_filename_lookup.set(level_filename, level_i);
            }

            //console.log("level_filename_lookup = " + printableForm(level_filename_lookup));
            let file_nodes = language_xml.querySelectorAll("file");
            for (let file_node of file_nodes)
            {
                let filename = file_node.getAttribute("source");
                //console.log("filename = " + filename);
                if (filename === __viewer_state.scenario_data["translated strings filename"])
                {
                    terminals.strings_xml = file_node;
                }
                else if (level_filename_lookup.has(filename))
                {
                    let level_i = level_filename_lookup.get(filename);

                    //let level_name = __viewer_state.terminal_collection.level_names[level_i];
                    terminals.levels_xml.set(level_i, file_node);

                    /*let level_name = file_node.querySelector("LEVEL")?.getAttribute("name");
                    terminals.levels_xml.set(level_name, file_node);
                    //__viewer_state.terminal_collection.level_names.push(level_name);
                    __viewer_state.terminal_collection.level_names[level_i] = level_name;
                    __viewer_state.terminal_collection.level_index_for_name.set(level_name, level_i);*/
                }
                else
                {
                    console.log("ERROR: unknown file \"" + filename + "\"");
                }
            }
        }

        //Use translated level names:
        //__viewer_state.terminal_collection.level_names = [];
        for (let lookup_name of __viewer_state.scenario_data["translated level names lookup keys"])
        {
            let level_name:string = lookupTranslatedString(lookup_name);
            //console.log("level_name = " + level_name);
            __viewer_state.terminal_collection.level_names.set(__viewer_state.terminal_collection.level_names.size, level_name);
        }

        //__viewer_state.terminal_collection.level_names.push("End Screen");
        //__viewer_state.terminal_collection.level_names.push("Credits");
        //__viewer_state.terminal_collection.level_names.push("Misc");
        //console.log("terminals.levels_xml = " + printableForm(terminals.levels_xml));

        //Load all the data simultaneously:
        //Old method.
        /*let base_language_url = new URL(base_url, window.location.href);
        base_language_url.pathname += language_data["location path"];
        let translated_strings_url = new URL(base_language_url);
        translated_strings_url.pathname += source_data["translated strings filename"];

        let translated_strings_fetch = fetch(translated_strings_url);
        let level_fetches = [];
        for (let level_filename of source_data["level filenames"])
        {
            let level_url = new URL(base_language_url);
            level_url.pathname += level_filename;
            level_fetches.push(fetch(level_url));
        }
        let translated_strings_fetch_response = await translated_strings_fetch;
        let level_fetch_responses = await Promise.all(level_fetches);*/


        //Deal with responses:
        /*let dom_parser = new DOMParser();
        let strings_text = await translated_strings_fetch_response.text();
        terminals.strings_xml = dom_parser.parseFromString(strings_text, "application/xml");
        let error_node = terminals.strings_xml.querySelector("parsererror");
        if (error_node)
        {
            console.log("Error while parsing strings.xml: " + printableForm(error_node));
            return;
        }
        //console.log("Strings XML: " + printableForm(strings_xml));
        //console.log("Terminal_26_00_0_02_00 = " + printableForm(terminals.strings_xml.querySelector("STRING[_locID=\"Terminal_26_00_0_02_00\"]")?.textContent));

        for (let level_index = 0; level_index < level_fetch_responses.length; level_index += 1)
        {
            let level_fetch_response = level_fetch_responses[level_index];
            let level_xml = dom_parser.parseFromString(await level_fetch_response.text(), "application/xml");
            let level_error_node = level_xml.querySelector("parsererror");
            if (level_error_node)
            {
                console.log("Error while parsing a level XML: " + printableForm(level_error_node));
                return;
            }
            let level_name = level_xml.querySelector("LEVEL")?.getAttribute("name");
            terminals.levels_xml.set(level_name, level_xml)
            __viewer_state.terminal_collection.level_names.push(level_name);
            //terminals.levels_xml.push(level_xml);
            //console.log("level name: " + level_name);
        }*/

    }
    else if (TerminalCollectionTypeIsBaseGame(__viewer_state.terminal_collection.type))
    {
        if (!preserve_storage)
        {
            __viewer_state.terminal_collection.storage = new StorageBaseGame();
        }
        let terminals: StorageBaseGame = <StorageBaseGame>__viewer_state.terminal_collection.storage;

        if (should_reload_terminals)
        {
            //load terminals:

            if ("terminal path" in __viewer_state.scenario_data)
            {
                let terminal_path = __viewer_state.scenario_data["terminal path"];

                let target_url = new URL(base_url);
                target_url.pathname += terminal_path;
                let response = await fetch(target_url, { priority: "high" });

                let response_json = await response.json();
                if (response_json)
                {
                    for (let level_i of Object.keys(response_json))
                    {
                        let level_text = response_json[level_i];
                        terminals.level_text.set(parseInt(level_i), level_text);
                    }
                }
            }
            if ("terminals" in __viewer_state.scenario_data)
            {
                for (let level_i of Object.keys(__viewer_state.scenario_data["terminals"]))
                {
                    let level_text = __viewer_state.scenario_data["terminals"][level_i];
                    terminals.level_text.set(parseInt(level_i), level_text);
                }
            }
        }
        


        for (let [level_i, level_text] of terminals.level_text)
        {
            __viewer_state.terminal_collection.levels_with_pages.set(level_i, true);
        }

        if (!__viewer_state.terminal_collection.levels_with_pages.has(level_index))
        {
            if ("default level" in __viewer_state.scenario_data)
            {
                level_index = parseInt(__viewer_state.scenario_data["default level"]);
            }
            else
            {
                if (__viewer_state.terminal_collection.levels_with_pages.has(0))
                {
                    level_index = 0;
                }
                else
                {
                    level_index = __viewer_state.terminal_collection.levels_with_pages.keys().next().value;
                }
            }
        }
        //Load data:
        //warning: duplicated from above. possibly unify?
        /*let level_filename = __viewer_state.current_scenario_data["level filenames"][level_index];
        let level_url = new URL(language_url);
        level_url.pathname += level_filename;
        let level_file_response_promise = fetch(level_url, { priority: "high" });

        let level_file_response = await level_file_response_promise;
        let level_file_text = await level_file_response.text();*/
        //let level_file_text = __current_language_terminals[String(level_index)];
        //terminals.level_text.set(level_index, level_file_text);


        //for (let level_name of source_data["level names"])
        if ("level names" in __viewer_state.scenario_data)
        {
            for (let [level_id_string, level_name] of Object.entries(__viewer_state.scenario_data["level names"]))
            {
                let level_id: number = parseInt(level_id_string);
                //console.log("level_name = " + level_name);
                //__viewer_state.terminal_collection.level_names.push(level_name);
                /*if (!(String(level_id) in __source_data["level filenames"]) && level_id !== 256)
                {
                    //console.log("skipping level " + String(level_id));
                    continue;
                }*/
                __viewer_state.terminal_collection.level_names.set(level_id, level_name as string);
            }
        }
    }
    else if (__viewer_state.terminal_collection.type === TerminalCollectionType.PID)
    {
        //Load data:
        __viewer_state.terminal_collection.storage = new StoragePID();

        let script_path = __viewer_state.scenario_data["scri path"];
        let str_path = __viewer_state.scenario_data["str# path"];

        let script_url = new URL(base_url);
        script_url.pathname += script_path;


        let string_url = new URL(base_url);
        string_url.pathname += str_path;

        let script_promise = fetch(script_url, { priority: "high" });
        let string_promise = fetch(string_url, { priority: "high" });
        let script_response = await script_promise;
        let string_response = await string_promise;
        let script_data = await script_response.json();

        __viewer_state.terminal_collection.storage.strings = await string_response.json();

        for (let name of Object.values(__viewer_state.scenario_data["scri names"]))
        {
            __viewer_state.terminal_collection.storage.proper_nouns.set(name.toLowerCase());
        }

        for (let name of ["Anna", "Fighter", "Street", "american", "americans", "america", "german", "germans", "germany", "States", "yankee", "nazi", "spanish"])
        {
            __viewer_state.terminal_collection.storage.proper_nouns.set(name.toLowerCase());
        }

        for (let name of ["m-79", "m-16", "p4", "mp-41"])
        {
            __viewer_state.terminal_collection.storage.capslock_nouns.set(name.toLowerCase());
        }

        //console.log("script_data = " + printableForm(script_data));

        for (let script_id_string of Object.keys(script_data))
        {
            let script_id = parseInt(script_id_string);
        	let soldier_data = script_data[script_id];
            let script: PIDScript = new PIDScript();
            __viewer_state.terminal_collection.storage.scripts.push(script);
            __viewer_state.terminal_collection.storage.script_id_to_script_indice.set(script_id, __viewer_state.terminal_collection.storage.scripts.length - 1);
            //console.log(String(soldier_id) + ": " + printableForm(soldier_data));
			
			script.corpse_type = soldier_data["corpse type"];
            script.id = script_id;
            if (String(script.id) in __viewer_state.scenario_data["scri names"])
            {
                script.name = __viewer_state.scenario_data["scri names"][String(script.id)];
            }
			
			//Parse instructions:
			for (instruction_data of soldier_data["instructions"])
			{
				//console.log("instruction data: " + printableForm(instruction_data));
				let instruction:PIDInstruction.Instruction = new PIDInstruction.Instruction();
				instruction.position = parseInt(instruction_data["position"]);
                script.instructions.push(instruction);
				script.instructions_lookup.set(instruction.position, script.instructions.length - 1);
				if (instruction_data["type"] === "test environment")
				{
					instruction.type = PIDInstruction.InstructionType.TEST_ENVIRONMENT;
					
					instruction.operand = new PIDInstruction.TestEnvironment();
					instruction.operand.target_instruction = parseInt(instruction_data["target"]);
					instruction.operand.condition = instruction_data["condition"];
				}
				else if (instruction_data["type"] === "test variable")
				{
					instruction.type = PIDInstruction.InstructionType.TEST_VARIABLE;
					
					instruction.operand = new PIDInstruction.TestVariable();
					instruction.operand.target_instruction = parseInt(instruction_data["target"]);
					instruction.operand.mask = parseInt(instruction_data["mask"]);
					instruction.operand.value = parseInt(instruction_data["value"]);
				}
				else if (instruction_data["type"] === "speak")
				{
					instruction.type = PIDInstruction.InstructionType.SPEAK;
					
					instruction.operand = new PIDInstruction.Speak();
					instruction.operand.comments = instruction_data["comments"];
				}
				else if (instruction_data["type"] === "listen")
				{
					instruction.type = PIDInstruction.InstructionType.LISTEN;

					instruction.operand = new PIDInstruction.Listen();
					
					for (let i = 0; i < instruction_data["words"].length; i += 1)
                    {
                        let word = instruction_data["words"][i];
                        let target_instruction = parseInt(instruction_data["words jump positions"][i]);
						/*let word = new PIDInstruction.ListenWord();
						word.word = instruction_data["words"][i];
						word.target_instruction = parseInt(instruction_data["words jump positions"][i]);*/

						if (!instruction.operand.words.has(target_instruction))
							instruction.operand.words.set(target_instruction, []);

						instruction.operand.words.get(target_instruction).push(word);
					}
				}
				else if (instruction_data["type"] === "set variable")
				{
					instruction.type = PIDInstruction.InstructionType.SET_VARIABLE;
					
					instruction.operand = new PIDInstruction.SetVariable();
					instruction.operand.mask = parseInt(instruction_data["mask"]);
					instruction.operand.value = parseInt(instruction_data["value"]);
				}
				else if (instruction_data["type"] === "perform action")
				{
					instruction.type = PIDInstruction.InstructionType.PERFORM_ACTION;
				}
			}
            
            //console.log("parsed script " + printableForm(script));
			//console.log("script.instructions = " + printableForm(script.instructions));
        }


        let level_names = [];

        if ("level names" in __viewer_state.scenario_data)
        {
            level_names = __viewer_state.scenario_data["level names"];
        }
        else if ("2018" in __viewer_state.terminal_collection.storage.strings)
        {
            level_names = __viewer_state.terminal_collection.storage.strings["2018"];
        }
        for (let level_id = 0; level_id < level_names.length; level_id += 1)
        {
            if (level_id > 24) continue; //secret level names that didn't make release
            let level_name = level_names[level_id];
            __viewer_state.terminal_collection.level_names.set(level_id, level_name);
        }
        for (let [item_name_index_string, item_picture_id] of Object.entries(__viewer_state.scenario_data["item name index to picture id"]))
        {
            let item_name_index = parseInt(item_name_index_string);
            __viewer_state.terminal_collection.storage.item_name_index_to_picture_id.set(item_name_index, item_picture_id);
        }

        for (let [level_id_string, script_ids] of Object.entries(__viewer_state.scenario_data["levels with scri"]))
        {
            let level_id = parseInt(level_id_string);
            __viewer_state.terminal_collection.storage.scripts_on_level.set(level_id, script_ids);

            __viewer_state.terminal_collection.levels_with_pages.set(level_id, true);
        }
        for (let [level_id_string, level_name] of Object.entries(__viewer_state.scenario_data["custom levels"]))
        {
            let level_id = parseInt(level_id_string);
            __viewer_state.terminal_collection.level_names.set(level_id, level_name);
            __viewer_state.terminal_collection.levels_with_pages.set(level_id, true);
        }
    }

    __viewer_state.terminal_collection.level_indices = Array.from(__viewer_state.terminal_collection.level_names.keys()).sort((a, b) => a - b);
    for (let i = 0; i < __viewer_state.terminal_collection.level_indices.length; i += 1)
    {
        __viewer_state.terminal_collection.reverse_level_indices.set(__viewer_state.terminal_collection.level_indices[i], i);
    }

    if ("chapter names" in __viewer_state.scenario_data)
    {
        for (let [level_i, name] of Object.entries(__viewer_state.scenario_data["chapter names"]))
        {
            __viewer_state.terminal_collection.chapter_names.set(parseInt(level_i), name);
        }
    }
    
    //Verify level_index is a level:
    
    if (!__viewer_state.terminal_collection.level_names.has(level_index))
    {
        level_index = __viewer_state.terminal_collection.level_names.keys().next().value;
    }
    
    
    //console.log("__viewer_state.terminal_collection.level_indices = " + printableForm(__viewer_state.terminal_collection.level_indices));
    //console.log("__viewer_state.terminal_collection.reverse_level_indices = " + printableForm(__viewer_state.terminal_collection.reverse_level_indices));

    //console.log("level_id = " + printableForm(level_id) + ", terminal_id = " + terminal_id);
    terminalDisplayLevel(level_index, terminal_index);

    //Set colors:
    for (let color_index = 0; color_index <= 7; color_index += 1)
    {
        let color_specification = lookupTerminalTextColor(color_index);
        document.documentElement.style.setProperty("--terminal-color-index-" + color_index, color_specification);
    }
    for (let color_index = 0; color_index < 26; color_index += 1)
    {
        let color_specification = lookupMacCLUTColor(color_index);
        document.documentElement.style.setProperty("--terminal-clut-color-index-" + color_index, color_specification);
    }
    document.documentElement.style.setProperty("--terminal-header-background-color", lookupMacCLUTColor(16));
    document.documentElement.style.setProperty("--terminal-header-text-color", lookupMacCLUTColor(17));
    //Update level name header height, for the sticky header:
    //recalculateTerminalHeaderHeight();

    //Update search params:
    updatePageURLToSearchParams(scenario, version, language, level_index, terminal_index, terminal_section_index);
    //updateLevelSelect();
    //updateLanguageSelect();
    //console.log("terminal_id = " + printableForm(terminal_id));


    //terminal_index is -1 if we don't have it set as a parameter; if that happens, don't scroll past the chapter art
    if (terminal_index >= 0)
    {
        scrollToTerminal(terminal_index, terminal_section_index);
    }
    /*let event_target:any = document.getElementById("terminal_display");
    if (window.innerWidth < __mobile_mode_switch_width)
    {
        event_target = window;
    }
    let event_listener = event_target.addEventListener("scroll", function ()
    {
        scrollToTerminal(terminal_index, terminal_section_index);
    }, {once: true});*/
}

async function loadContent()
{
    let scenario_response = await fetch("scenarios/index.json", { priority:"high" });

    if (!scenario_response.ok)
    {
        return;
    }
    let scenario_index = await scenario_response.json();
    __default_data = scenario_index["default"];

    let new_scenarios = {}
    for (let scenario of scenario_index["scenarios"])
    {
        //Convert automatic paths into full paths:
        if (!("type" in scenario && scenario["type"] === "automatic"))
        {
            continue;
        }
        if (!("allow sorting of scenarios" in scenario) || scenario["allow sorting of scenarios"] === "true")
        {
            //Sort by scenario name, but not scenario version.
            //That way we can have things like "Prologue" before "Chapter 1".
            let number_paths_to_take_into_account_for_sorting = 2;
            if ("prefix path count" in scenario)
            {
                let prefix_path_count = parseInt(scenario["prefix path count"]);
                number_paths_to_take_into_account_for_sorting = prefix_path_count + 1;
            }
            scenario["paths"] = scenario["paths"].sort((a, b) => { let aa = a.split("/").slice(0, number_paths_to_take_into_account_for_sorting).join("/"); let bb = b.split("/").slice(0, number_paths_to_take_into_account_for_sorting).join("/"); return aa.localeCompare(bb);  });
        }
        for (let path of scenario["paths"])
        {
            let split = path.split("/");
            let pos = 0;
            if (split.length > 3)
                pos += 1;
            let scenario_name = split[pos];
            pos += 1;
            let scenario_version = split[pos];
            pos += 1;
            let scenario_language = split[pos];
            pos += 1;

            let new_scenario = {};

            if ("name overrides" in scenario && scenario_name in scenario["name overrides"])
            {
                scenario_name = scenario["name overrides"][scenario_name];
            }
            if ("version subtitle override" in scenario && scenario_name in scenario["version subtitle override"])
            {
                new_scenario["version subtitle override"] = scenario["version subtitle override"][scenario_name];
            }
            if (scenario_name in new_scenarios)
            {
                new_scenario = new_scenarios[scenario_name];
            }
            else
            {
                new_scenarios[scenario_name] = new_scenario;
            }
            new_scenario["name"] = scenario_name;
            new_scenario["category"] = scenario["category"];
            new_scenario["importance"] = scenario["importance"];

            if (!("allow sorting of versions" in scenario && scenario["allow sorting of versions"] === "false"))
            {
                new_scenario["allow sorting of versions"] = true;
            }

            if ("default paths" in scenario && path in scenario["default paths"])
                new_scenario["default version"] = scenario_version;

            if (!("versions" in new_scenario))
                new_scenario["versions"] = {}
            if (!(scenario_version in new_scenario["versions"]))
                new_scenario["versions"][scenario_version] = {};
            new_scenario["versions"][scenario_version][scenario_language] = path;
        }
    }
    for (let scenario_name of Object.keys(new_scenarios))
    {
        let scenario = new_scenarios[scenario_name];
        //console.log("adding scenario " + printableForm(scenario));
        scenario_index["scenarios"].push(scenario);
    }
    //console.log("source_urls = " + printableForm(source_urls));
    //Parse basic scenario data:
    for (let scenario of scenario_index["scenarios"])
    {
        if ("type" in scenario && scenario["type"] === "automatic")
            continue;
        let info: ScenarioInfo = new ScenarioInfo();
        info.name = scenario.name;
        if ("path" in scenario)
            info.path = scenario.path;
        info.category = scenario.category;
        info.importance = scenario.importance;
        if (scenario["version subtitle override"])
        {
            info.version_subtitle_override = scenario["version subtitle override"];
        }
        if ("default version" in scenario)
        {
            info.default_version = scenario["default version"];
        }
        if ("allow sorting of versions" in scenario && scenario["allow sorting of versions"] === "true")
        {
            info.allow_version_sorting = true;
        }
        if ("versions" in scenario)
        {
            for (let [version, json_languages] of Object.entries(scenario["versions"]))
            {
                let scenario_languages = new ScenarioLanguages();
                for (let [language, path] of Object.entries(json_languages))
                {
                    scenario_languages.languages.set(language, path);
                }
                info.versions.set(version, scenario_languages);
            }
            //console.log("info.versions = " + printableForm(info.versions));
        }
        __scenarios_info.set(info.name, info);

        let base_url = new URL("scenarios/", window.location.href);
        base_url.pathname += info.path;
        if (!base_url.pathname.endsWith("/"))
            base_url.pathname += "/";
        //__scenarios_base_urls.set(info.name, base_url);
    }

    //Fetch them all simultaneously because HTTP/3 lets us do that:

    //These two have synced indices:
    /*let fetch_promises: Promise<Response>[] = [];
    let scenario_base_urls: URL[] = [];
    for (let scenario_url of scenario_index["scenario paths"])
    {
        //console.log("source " + source_url);
        let target_url = new URL("scenarios/", window.location.href);
        target_url.pathname += scenario_url;
        if (!target_url.pathname.endsWith("/"))
            target_url.pathname += "/";
        scenario_base_urls.push(new URL(target_url));
        target_url.pathname += "index.json";
        //console.log("fetching " + printableForm(target_url));
        fetch_promises.push(fetch(target_url, {priority:"high"}));
    }

    let responses = await Promise.all(fetch_promises);
    for (let i = 0; i < responses.length; i += 1)
    {
        let response = responses[i];
        let scenario_base_url:URL = scenario_base_urls[i];
        if (!response.ok) continue;
        let scenario_json = await response.json();
        let name = scenario_json["name"];
        __scenarios_old.set(name, scenario_json);
        __scenarios_base_urls.set(name, scenario_base_url);
    }*/

    //console.log("__sources = " + printableForm(__sources));
    //console.log("__sources_base_urls = " + printableForm(__sources_base_urls));

    //Load preferred source:
    let preferred_scenario_name = "Marathon 2";

    if (!__scenarios_info.has(preferred_scenario_name))
    {
        preferred_scenario_name = __scenarios_info.keys().next().value;
    }
    //FIXME use preferred language:
    const url_parameters = new URLSearchParams(window.location.search);
    let param_scenario = url_parameters.get(mapSearchParamater("scenario")) ?? preferred_scenario_name;
    let param_version = url_parameters.get(mapSearchParamater("version")) ?? "";
    let param_language = url_parameters.get(mapSearchParamater("language")) ?? "English";
    let param_level = url_parameters.get(mapSearchParamater("level")) ?? "-10000";
    let param_terminal = url_parameters.get(mapSearchParamater("terminal")) ?? "-1";
    let param_mode = url_parameters.get(mapSearchParamater("section")) ?? "0";

    //Is this a valid scenario?
    //FIXME write that
    preferred_scenario_name = param_scenario;
    let preferred_language = param_language;
    let target_level_id:number = parseInt(param_level);
    let target_terminal: number = parseInt(param_terminal);
    let target_terminal_mode: number = parseInt(param_mode);
    loadLevel(preferred_scenario_name, param_version, preferred_language, target_level_id, target_terminal, target_terminal_mode);
}

async function testJPEGXL()
{
    if (await browserCanDecodeJPEGXL()) return;

    let local_storage_key = "saw jpeg-xl warning message";
    let last_time = localStorage.getItem(local_storage_key);
    if (last_time)
    {
        let delta = Date.now() - last_time;

        //bug them after a month
        if (delta < 30 * 24 * 60 * 60 * 1000)
        {
            return;
        }
    }
    let main_container = document.getElementById("terminal_main_container");


    let warning_message = document.createElement("div");
    warning_message.classList.add("t_c0");
    warning_message.classList.add("clickable");
    warning_message.classList.add("top-warning-message");
    warning_message.id = "warning_message_jpeg_xl";
    warning_message.addEventListener("click", function (e) { localStorage.setItem(local_storage_key, Date.now()); e.target.remove(); });

    let text = document.createElement("div");
    warning_message.append(text);
    text.classList.add("top-warning-message-inner");
    text.textContent = "Warning: Images will not load. Upgrade your browser. (Safari, Firefox, or Chromium)"; //this page best viewed in Netscape Navigator
    main_container?.parentElement.prepend(warning_message);
}

async function ContentSetup()
{
    loadContent();

    testJPEGXL();

    document.documentElement.style.setProperty("--screen-scaling", String(__screen_scaling));

    //window.addEventListener("resize", resizeEventFired);
    document.addEventListener("keydown", keydownEventFired);
    bindFunctionForKeydown("ArrowLeft", leftArrowKeydown);
    bindFunctionForKeydown("ArrowRight", rightArrowKeydown);
}

if (document.readyState === "loading")
{
    window.addEventListener("DOMContentLoaded", ContentSetup);
}
else
{
    ContentSetup();
}