import {
  defaultLayoutFor,
  routeParameters,
  type ApiConfig,
  type ComponentDefinition,
  type ComponentType,
  type PageDefinition
} from "./model";

import { registry } from "./registry";

export type TemplateCategory =
  | "Authentication"
  | "Forms"
  | "Dashboard"
  | "Media"
  | "E-commerce"
  | "General";

export interface TemplateBuild {
  components: ComponentDefinition[];
  apis: ApiConfig[];
}

export interface BuiltInTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  width: number;
  height: number;
  suggestedRoute?: string;
  build: () => TemplateBuild;
}

type LayoutInput = {
  x: number;
  y: number;
  w?: number;
  h?: number;
};

function layoutFor(
  type: ComponentType,
  layout: LayoutInput
) {
  const base = defaultLayoutFor(type, layout.x, layout.y);

  return {
    x: layout.x,
    y: layout.y,
    width: layout.w ?? base.width,
    height: layout.h ?? base.height
  };
}

function comp<T extends ComponentType>(
  type: T,
  id: string,
  parent: string | null,
  props: Record<string, unknown> = {},
  layout?: LayoutInput
): ComponentDefinition {
  const created = registry[type].create(
    crypto.randomUUID(),
    id,
    parent
  );

  const merged: Record<string, unknown> = {
    ...created,
    ...props
  };

  if (layout) {
    merged.layout = layoutFor(type, layout);
  }

  return merged as ComponentDefinition;
}

function api(
  name: string,
  method: ApiConfig["method"],
  url: string,
  trigger: ApiConfig["trigger"]
): ApiConfig {
  return {
    key: crypto.randomUUID(),
    name,
    method,
    url,
    trigger,
    timeoutMs: 15000,
    authentication: "none"
  };
}

function action(
  value: Record<string, unknown>
): Record<string, unknown> {
  return {
    key: crypto.randomUUID(),
    ...value
  };
}

function formGroup(options: {
  id: string;
  layout: LayoutInput;
  props?: Record<string, unknown>;
  fields: Array<{
    type: ComponentType;
    id: string;
    props?: Record<string, unknown>;
  }>;
}): ComponentDefinition[] {
  const key = crypto.randomUUID();

  const form = comp(
    "form",
    options.id,
    null,
    {
      formLayout: "vertical",
      gap: 14,
      padding: 24,
      align: "stretch",
      autoHeight: true,
      submitOnEnter: true,
      validateOn: "submit",
      showValidationErrors: true,
      requestFormat: "json",
      autoCollect: true,
      ...(options.props ?? {})
    },
    options.layout
  );

  const base = { ...form, key } as ComponentDefinition;

  const fields = options.fields.map((field) =>
    comp(field.type, field.id, key, field.props ?? {})
  );

  return [base, ...fields];
}

function binding(
  property: string,
  path: string
) {
  return { [property]: path };
}

const loginTemplate: BuiltInTemplate = {
  id: "login",
  name: "Login",
  category: "Authentication",
  description:
    "Email and password form connected to a login API.",
  width: 1440,
  height: 900,
  suggestedRoute: "/login",
  build: () => {
    const login = api(
      "login",
      "POST",
      "https://api.example.com/auth/login",
      "formSubmit"
    );

    const components: ComponentDefinition[] = [
      comp(
        "container",
        "loginCard",
        null,
        {
          design: {
            backgroundColor: "#ffffff",
            borderRadius: 20,
            borderColor: "#e2e8f0",
            borderWidth: 1,
            borderStyle: "solid",
            shadow: "large"
          }
        },
        { x: 480, y: 150, w: 480, h: 560 }
      ),
      comp(
        "heading",
        "loginHeading",
        "loginCard",
        { content: "Welcome back", size: 30 },
        { x: 40, y: 36, w: 400, h: 44 }
      ),
      comp(
        "text",
        "loginSubtitle",
        "loginCard",
        {
          content: "Sign in to continue to your account.",
          size: 15
        },
        { x: 40, y: 84, w: 400, h: 46 }
      ),
      ...formGroup({
        id: "loginForm",
        layout: { x: 40, y: 140, w: 400, h: 360 },
        props: {
          name: "loginForm",
          submitLabel: "Sign in",
          formLayout: "vertical",
          padding: 0,
          gap: 14,
          onSubmit: [
            action({
              type: "callApi",
              apiId: login.key,
              bodyFromForm: true
            }),
            action({
              type: "navigate",
              route: "/dashboard"
            })
          ]
        },
        fields: [
          {
            type: "input",
            id: "loginEmail",
            props: {
              label: "Email",
              placeholder: "Enter your email",
              inputType: "email",
              fieldName: "email",
              required: true,
              validation: {
                required: true,
                emailFormat: true
              }
            }
          },
          {
            type: "input",
            id: "loginPassword",
            props: {
              label: "Password",
              placeholder: "Enter your password",
              inputType: "password",
              fieldName: "password",
              required: true,
              showPasswordToggle: true,
              showStrength: false,
              showRequirements: false,
              validation: {
                required: true
              }
            }
          },
          {
            type: "checkbox",
            id: "loginRemember",
            props: {
              label: "Remember me",
              fieldName: "remember"
            }
          },
          {
            type: "link",
            id: "loginForgot",
            props: {
              label: "Forgot password?",
              href: "/forgot-password",
              linkType: "internal"
            }
          }
        ]
      }),
      comp(
        "link",
        "loginRegisterLink",
        "loginCard",
        {
          label: "Create a new account",
          href: "/register",
          linkType: "internal"
        },
        { x: 40, y: 508, w: 400, h: 28 }
      )
    ];

    // Fields are flow children of the form; remove the layout
    // that comp() may have added for links inside the form.
    for (const component of components) {
      if (component.id === "loginForgot") {
        delete (component as { layout?: unknown }).layout;
      }
    }

    return { components, apis: [login] };
  }
};

const registerTemplate: BuiltInTemplate = {
  id: "register",
  name: "Register",
  category: "Authentication",
  description:
    "Create-account form with password confirmation and terms.",
  width: 1440,
  height: 900,
  suggestedRoute: "/register",
  build: () => {
    const register = api(
      "register",
      "POST",
      "https://api.example.com/auth/register",
      "formSubmit"
    );

    const components: ComponentDefinition[] = [
      comp(
        "heading",
        "registerHeading",
        null,
        { content: "Create account", size: 32 },
        { x: 500, y: 60, w: 440, h: 48 }
      ),
      ...formGroup({
        id: "registerForm",
        layout: { x: 480, y: 130, w: 480, h: 680 },
        props: {
          name: "registerForm",
          submitLabel: "Create account",
          onSubmit: [
            action({
              type: "callApi",
              apiId: register.key,
              bodyFromForm: true
            }),
            action({
              type: "notify",
              message: "Account created. Please sign in."
            }),
            action({
              type: "navigate",
              route: "/login"
            })
          ]
        },
        fields: [
          {
            type: "input",
            id: "registerFullName",
            props: {
              label: "Full name",
              placeholder: "Sam",
              fieldName: "fullName",
              required: true,
              validation: { required: true, minLength: 2 }
            }
          },
          {
            type: "input",
            id: "registerEmail",
            props: {
              label: "Email",
              placeholder: "sam@example.com",
              inputType: "email",
              fieldName: "email",
              required: true,
              validation: {
                required: true,
                emailFormat: true
              }
            }
          },
          {
            type: "input",
            id: "registerPassword",
            props: {
              label: "Password",
              placeholder: "Create a password",
              inputType: "password",
              fieldName: "password",
              required: true,
              showPasswordToggle: true,
              showStrength: true,
              showRequirements: true,
              validation: {
                required: true,
                minLength: 8,
                uppercase: true,
                number: true
              }
            }
          },
          {
            type: "input",
            id: "registerConfirm",
            props: {
              label: "Confirm password",
              placeholder: "Repeat the password",
              inputType: "password",
              fieldName: "confirmPassword",
              required: true,
              showPasswordToggle: true,
              showStrength: false,
              validation: {
                required: true,
                matchField: "password",
                errorMessage: "Passwords do not match."
              }
            }
          },
          {
            type: "input",
            id: "registerAge",
            props: {
              label: "Age",
              placeholder: "22",
              inputType: "number",
              fieldName: "age",
              validation: { min: 1, max: 120, integer: true }
            }
          },
          {
            type: "dropdown",
            id: "registerCountry",
            props: {
              label: "Country",
              fieldName: "country",
              options: ["India", "United States", "United Kingdom", "Germany"],
              validation: { required: true }
            }
          },
          {
            type: "checkbox",
            id: "registerTerms",
            props: {
              label: "Accept terms and conditions",
              fieldName: "acceptTerms",
              required: true,
              validation: {
                required: true,
                mustBeChecked: true
              }
            }
          }
        ]
      })
    ];

    return { components, apis: [register] };
  }
};

const forgotPasswordTemplate: BuiltInTemplate = {
  id: "forgot-password",
  name: "Forgot password",
  category: "Authentication",
  description:
    "Ask for an email and trigger a reset request.",
  width: 1440,
  height: 900,
  suggestedRoute: "/forgot-password",
  build: () => {
    const reset = api(
      "forgotPassword",
      "POST",
      "https://api.example.com/auth/forgot-password",
      "formSubmit"
    );

    return {
      components: [
        comp(
          "heading",
          "forgotHeading",
          null,
          { content: "Forgot password?", size: 30 },
          { x: 500, y: 180, w: 440, h: 44 }
        ),
        comp(
          "text",
          "forgotText",
          null,
          {
            content:
              "Enter your email address. We will send a reset link.",
            size: 15
          },
          { x: 500, y: 230, w: 440, h: 48 }
        ),
        ...formGroup({
          id: "forgotForm",
          layout: { x: 500, y: 300, w: 440, h: 220 },
          props: {
            name: "forgotForm",
            padding: 0,
            submitLabel: "Send reset link",
            onSubmit: [
              action({
                type: "callApi",
                apiId: reset.key,
                bodyFromForm: true
              }),
              action({
                type: "notify",
                message: "Check your email for the reset link."
              }),
              action({
                type: "navigate",
                route: "/login"
              })
            ]
          },
          fields: [
            {
              type: "input",
              id: "forgotEmail",
              props: {
                label: "Email",
                placeholder: "Enter your email",
                inputType: "email",
                fieldName: "email",
                required: true,
                validation: {
                  required: true,
                  emailFormat: true
                }
              }
            }
          ]
        }),
        comp(
          "link",
          "forgotBack",
          null,
          {
            label: "Back to login",
            href: "/login",
            linkType: "internal"
          },
          { x: 500, y: 540, w: 200, h: 28 }
        )
      ],
      apis: [reset]
    };
  }
};

const dashboardTemplate: BuiltInTemplate = {
  id: "dashboard",
  name: "Dashboard",
  category: "Dashboard",
  description:
    "Sidebar, statistics cards, profile block and logout.",
  width: 1440,
  height: 900,
  suggestedRoute: "/dashboard",
  build: () => {
    const components: ComponentDefinition[] = [
      comp(
        "container",
        "dashSidebar",
        null,
        {
          design: {
            backgroundColor: "#0f172a",
            borderRadius: 0
          }
        },
        { x: 0, y: 0, w: 240, h: 900 }
      ),
      comp(
        "heading",
        "dashBrand",
        "dashSidebar",
        {
          content: "Zyntax App",
          size: 22,
          design: { textColor: "#ffffff" }
        },
        { x: 24, y: 30, w: 190, h: 32 }
      ),
      comp(
        "link",
        "dashHomeLink",
        "dashSidebar",
        {
          label: "Overview",
          href: "/dashboard",
          linkType: "internal",
          design: { textColor: "#c7d2fe" }
        },
        { x: 24, y: 96, w: 190, h: 28 }
      ),
      comp(
        "link",
        "dashProfileLink",
        "dashSidebar",
        {
          label: "Profile",
          href: "/profile",
          linkType: "internal",
          design: { textColor: "#c7d2fe" }
        },
        { x: 24, y: 132, w: 190, h: 28 }
      ),
      comp(
        "heading",
        "dashTitle",
        null,
        { content: "Overview", size: 32 },
        { x: 280, y: 36, w: 500, h: 48 }
      ),
      comp(
        "text",
        "dashWelcome",
        null,
        {
          content: "Welcome back, {{currentUser.name}}!",
          size: 16
        },
        { x: 280, y: 86, w: 500, h: 30 }
      ),
      comp(
        "container",
        "dashStatUsers",
        null,
        {
          design: {
            backgroundColor: "#eef2ff",
            borderRadius: 16
          }
        },
        { x: 280, y: 140, w: 240, h: 120 }
      ),
      comp(
        "text",
        "dashStatUsersLabel",
        "dashStatUsers",
        { content: "Total users", size: 14 },
        { x: 20, y: 18, w: 200, h: 24 }
      ),
      comp(
        "heading",
        "dashStatUsersValue",
        "dashStatUsers",
        { content: "1,248", size: 30 },
        { x: 20, y: 50, w: 200, h: 40 }
      ),
      comp(
        "container",
        "dashStatSales",
        null,
        {
          design: {
            backgroundColor: "#ecfdf5",
            borderRadius: 16
          }
        },
        { x: 550, y: 140, w: 240, h: 120 }
      ),
      comp(
        "text",
        "dashStatSalesLabel",
        "dashStatSales",
        { content: "Revenue", size: 14 },
        { x: 20, y: 18, w: 200, h: 24 }
      ),
      comp(
        "heading",
        "dashStatSalesValue",
        "dashStatSales",
        { content: "$8,420", size: 30 },
        { x: 20, y: 50, w: 200, h: 40 }
      ),
      comp(
        "avatar",
        "dashAvatar",
        null,
        {
          size: 72,
          shape: "circle",
          bindings: binding("src", "currentUser.avatar")
        },
        { x: 1140, y: 36, w: 72, h: 72 }
      ),
      comp(
        "heading",
        "dashUserName",
        null,
        {
          content: "{{currentUser.name}}",
          size: 18
        },
        { x: 1224, y: 44, w: 180, h: 28 }
      ),
      comp(
        "button",
        "dashLogout",
        null,
        {
          label: "Logout",
          onClick: [action({ type: "logout" })]
        },
        { x: 1224, y: 78, w: 120, h: 40 }
      )
    ];

    return { components, apis: [] };
  }
};

const profileTemplate: BuiltInTemplate = {
  id: "profile",
  name: "Profile",
  category: "Dashboard",
  description:
    "Profile card bound to the current user and an update form.",
  width: 1440,
  height: 900,
  suggestedRoute: "/profile",
  build: () => {
    const updateProfile = api(
      "updateProfile",
      "PATCH",
      "https://api.example.com/profile",
      "formSubmit"
    );

    return {
      components: [
        comp(
          "avatar",
          "profileAvatar",
          null,
          {
            size: 120,
            shape: "circle",
            bindings: binding("src", "currentUser.avatar")
          },
          { x: 120, y: 80, w: 120, h: 120 }
        ),
        comp(
          "heading",
          "profileName",
          null,
          {
            content: "{{currentUser.name}}",
            size: 30
          },
          { x: 270, y: 96, w: 400, h: 44 }
        ),
        comp(
          "text",
          "profileEmail",
          null,
          {
            content: "{{currentUser.email}}",
            size: 15
          },
          { x: 270, y: 146, w: 400, h: 28 }
        ),
        comp(
          "heading",
          "profileFormHeading",
          null,
          { content: "Edit profile", size: 22 },
          { x: 120, y: 250, w: 400, h: 32 }
        ),
        ...formGroup({
          id: "profileForm",
          layout: { x: 120, y: 300, w: 440, h: 360 },
          props: {
            name: "profileForm",
            padding: 0,
            submitLabel: "Save changes",
            onSubmit: [
              action({
                type: "callApi",
                apiId: updateProfile.key,
                bodyFromForm: true
              }),
              action({
                type: "notify",
                message: "Profile updated."
              }),
              action({
                type: "loadCurrentUser"
              })
            ]
          },
          fields: [
            {
              type: "input",
              id: "profileFullName",
              props: {
                label: "Full name",
                placeholder: "Your name",
                fieldName: "name",
                validation: { required: true }
              }
            },
            {
              type: "input",
              id: "profileEmailField",
              props: {
                label: "Email",
                placeholder: "you@example.com",
                inputType: "email",
                fieldName: "email",
                validation: { emailFormat: true }
              }
            },
            {
              type: "textarea",
              id: "profileBio",
              props: {
                label: "Bio",
                placeholder: "Tell people about yourself",
                rows: 3,
                fieldName: "bio"
              }
            }
          ]
        })
      ],
      apis: [updateProfile]
    };
  }
};

const videoCardTemplate: BuiltInTemplate = {
  id: "video-card",
  name: "Video card",
  category: "Media",
  description:
    "Repeating video card with thumbnail, title and channel.",
  width: 1440,
  height: 900,
  build: () => {
    const getVideos = api(
      "getVideos",
      "GET",
      "https://api.example.com/videos",
      "pageLoad"
    );

    return {
      components: [
        comp(
          "container",
          "videoCard",
          null,
          {
            repeat: {
              enabled: true,
              source: "getVideos.data.videos",
              keyField: "id",
              layout: "grid",
              gap: 16,
              columns: { desktop: 3, tablet: 2, mobile: 1 },
              maxItems: 20,
              emptyText: "No videos found.",
              loadingText: "Loading videos…",
              errorText: "Could not load videos."
            },
            design: {
              backgroundColor: "#ffffff",
              borderRadius: 14,
              borderColor: "#e2e8f0",
              borderWidth: 1,
              borderStyle: "solid"
            }
          },
          { x: 60, y: 60, w: 380, h: 300 }
        ),
        comp(
          "image",
          "videoCardThumb",
          "videoCard",
          {
            source: "dynamic",
            asset: null,
            height: 180,
            fit: "cover",
            bindings: binding("src", "item.thumbnail")
          },
          { x: 0, y: 0, w: 380, h: 180 }
        ),
        comp(
          "heading",
          "videoCardTitle",
          "videoCard",
          {
            content: "{{item.title}}",
            size: 18,
            bindings: binding("content", "item.title")
          },
          { x: 18, y: 192, w: 344, h: 30 }
        ),
        comp(
          "text",
          "videoCardChannel",
          "videoCard",
          {
            content: "{{item.channel}}",
            size: 14,
            bindings: binding("content", "item.channel")
          },
          { x: 18, y: 224, w: 344, h: 24 }
        ),
        comp(
          "text",
          "videoCardViews",
          "videoCard",
          {
            content: "{{item.views}} views",
            size: 12,
            design: { textColor: "#64748b" }
          },
          { x: 18, y: 250, w: 344, h: 22 }
        )
      ],
      apis: [getVideos]
    };
  }
};

const videoWatchTemplate: BuiltInTemplate = {
  id: "video-watch",
  name: "Video watch page",
  category: "Media",
  description:
    "Dynamic /watch/:view page with player, comments and recommendations.",
  width: 1440,
  height: 900,
  suggestedRoute: "/watch/:id",
  build: () => {
    const getVideo = api(
      "getVideo",
      "GET",
      "https://api.example.com/videos/{{route.id}}",
      "pageLoad"
    );
    const getRecommendations = api(
      "getRecommendations",
      "GET",
      "https://api.example.com/videos/{{route.id}}/recommendations",
      "pageLoad"
    );
    const getComments = api(
      "getComments",
      "GET",
      "https://api.example.com/videos/{{route.id}}/comments",
      "pageLoad"
    );
    const addComment = api(
      "addComment",
      "POST",
      "https://api.example.com/videos/{{route.id}}/comments",
      "formSubmit"
    );
    const likeVideo = api(
      "likeVideo",
      "POST",
      "https://api.example.com/videos/{{route.id}}/like",
      "buttonClick"
    );
    const subscribe = api(
      "subscribe",
      "POST",
      "https://api.example.com/channels/{{getVideo.data.channelId}}/subscribe",
      "buttonClick"
    );

    return {
      components: [
        comp(
          "video",
          "watchPlayer",
          null,
          {
            source: "dynamic",
            asset: null,
            height: 460,
            fit: "contain",
            controls: true,
            muted: false,
            bindings: binding("src", "getVideo.data.videoUrl")
          },
          { x: 32, y: 30, w: 840, h: 460 }
        ),
        comp(
          "heading",
          "watchTitle",
          null,
          {
            content: "{{getVideo.data.title}}",
            size: 26,
            bindings: binding("content", "getVideo.data.title")
          },
          { x: 32, y: 510, w: 820, h: 40 }
        ),
        comp(
          "avatar",
          "watchChannelAvatar",
          null,
          {
            size: 48,
            shape: "circle",
            bindings: binding(
              "src",
              "getVideo.data.channel.avatar"
            )
          },
          { x: 32, y: 566, w: 48, h: 48 }
        ),
        comp(
          "heading",
          "watchChannelName",
          null,
          {
            content: "{{getVideo.data.channel.name}}",
            size: 16,
            bindings: binding(
              "content",
              "getVideo.data.channel.name"
            )
          },
          { x: 92, y: 572, w: 300, h: 28 }
        ),
        comp(
          "button",
          "watchSubscribe",
          null,
          {
            label: "Subscribe",
            onClick: [
              action({
                type: "callApi",
                apiId: subscribe.key
              }),
              action({
                type: "notify",
                message: "Subscribed."
              })
            ]
          },
          { x: 620, y: 568, w: 130, h: 40 }
        ),
        comp(
          "button",
          "watchLike",
          null,
          {
            label: "Like",
            onClick: [
              action({
                type: "callApi",
                apiId: likeVideo.key
              }),
              action({
                type: "refreshApi",
                apiId: getVideo.key
              })
            ]
          },
          { x: 760, y: 568, w: 100, h: 40 }
        ),
        comp(
          "text",
          "watchDescription",
          null,
          {
            content: "{{getVideo.data.description}}",
            size: 15,
            bindings: binding(
              "content",
              "getVideo.data.description"
            )
          },
          { x: 32, y: 634, w: 820, h: 80 }
        ),
        comp(
          "heading",
          "watchCommentsHeading",
          null,
          { content: "Comments", size: 20 },
          { x: 32, y: 736, w: 300, h: 30 }
        ),
        ...formGroup({
          id: "commentForm",
          layout: { x: 32, y: 776, w: 820, h: 130 },
          props: {
            name: "commentForm",
            padding: 0,
            gap: 8,
            submitLabel: "Add comment",
            formLayout: "horizontal",
            align: "center",
            onSubmit: [
              action({
                type: "callApi",
                apiId: addComment.key,
                bodyFromForm: true
              }),
              action({
                type: "refreshApi",
                apiId: getComments.key
              }),
              action({
                type: "notify",
                message: "Comment added."
              })
            ]
          },
          fields: [
            {
              type: "input",
              id: "commentInput",
              props: {
                label: "Add a comment",
                placeholder: "Write a comment...",
                fieldName: "comment",
                validation: { required: true }
              }
            }
          ]
        }),
        comp(
          "container",
          "watchRecommendations",
          null,
          {
            repeat: {
              enabled: true,
              source: "getRecommendations.data",
              keyField: "id",
              layout: "grid",
              gap: 12,
              columns: { desktop: 1, tablet: 1, mobile: 1 },
              maxItems: 10,
              emptyText: "No recommendations.",
              loadingText: "Loading recommendations…",
              errorText: "Could not load recommendations."
            }
          },
          { x: 900, y: 30, w: 500, h: 800 }
        ),
        comp(
          "container",
          "watchRecCard",
          "watchRecommendations",
          {
            onClick: [
              action({
                type: "navigate",
                route: "/watch/:id",
                params: { id: "{{item.id}}" }
              })
            ]
          },
          { x: 0, y: 0, w: 480, h: 106 }
        ),
        comp(
          "image",
          "watchRecImage",
          "watchRecCard",
          {
            source: "dynamic",
            asset: null,
            height: 96,
            fit: "cover",
            bindings: binding("src", "item.thumbnail")
          },
          { x: 0, y: 5, w: 160, h: 96 }
        ),
        comp(
          "heading",
          "watchRecTitle",
          "watchRecCard",
          {
            content: "{{item.title}}",
            size: 16,
            bindings: binding("content", "item.title")
          },
          { x: 172, y: 10, w: 300, h: 28 }
        ),
        comp(
          "text",
          "watchRecChannel",
          "watchRecCard",
          {
            content: "{{item.channel}}",
            size: 13,
            bindings: binding("content", "item.channel")
          },
          { x: 172, y: 40, w: 300, h: 24 }
        ),
        comp(
          "text",
          "watchRecViews",
          "watchRecCard",
          {
            content: "{{item.views}} views",
            size: 12
          },
          { x: 172, y: 66, w: 300, h: 22 }
        )
      ],
      apis: [
        getVideo,
        getRecommendations,
        getComments,
        addComment,
        likeVideo,
        subscribe
      ]
    };
  }
};

const videoListingTemplate: BuiltInTemplate = {
  id: "video-listing",
  name: "Video listing",
  category: "Media",
  description:
    "Search field and a repeating grid of video cards.",
  width: 1440,
  height: 900,
  build: () => {
    const getVideos = api(
      "getVideos",
      "GET",
      "https://api.example.com/videos",
      "valueChange"
    );

    return {
      components: [
        comp(
          "heading",
          "listHeading",
          null,
          { content: "Videos", size: 30 },
          { x: 60, y: 40, w: 400, h: 44 }
        ),
        comp(
          "input",
          "listSearch",
          null,
          {
            label: "Search",
            placeholder: "Search videos...",
            inputType: "search",
            fieldName: "search",
            bindVariable: "searchText"
          },
          { x: 60, y: 100, w: 420, h: 72 }
        ),
        comp(
          "container",
          "listGrid",
          null,
          {
            repeat: {
              enabled: true,
              source: "getVideos.data.videos",
              keyField: "id",
              layout: "grid",
              gap: 16,
              columns: { desktop: 3, tablet: 2, mobile: 1 },
              maxItems: 20,
              emptyText: "No videos found.",
              loadingText: "Loading videos…",
              errorText: "Could not load videos."
            }
          },
          { x: 60, y: 190, w: 1320, h: 640 }
        ),
        comp(
          "container",
          "listCard",
          "listGrid",
          {
            onClick: [
              action({
                type: "navigate",
                route: "/watch/:id",
                params: { id: "{{item.id}}" }
              })
            ]
          },
          { x: 0, y: 0, w: 400, h: 270 }
        ),
        comp(
          "image",
          "listThumb",
          "listCard",
          {
            source: "dynamic",
            asset: null,
            height: 170,
            fit: "cover",
            bindings: binding("src", "item.thumbnail")
          },
          { x: 0, y: 0, w: 400, h: 170 }
        ),
        comp(
          "heading",
          "listTitle",
          "listCard",
          {
            content: "{{item.title}}",
            size: 17,
            bindings: binding("content", "item.title")
          },
          { x: 14, y: 182, w: 372, h: 28 }
        ),
        comp(
          "text",
          "listChannel",
          "listCard",
          {
            content: "{{item.channel}}",
            size: 13,
            bindings: binding("content", "item.channel")
          },
          { x: 14, y: 212, w: 372, h: 22 }
        )
      ],
      apis: [getVideos]
    };
  }
};

const productCardTemplate: BuiltInTemplate = {
  id: "product-card",
  name: "Product card",
  category: "E-commerce",
  description:
    "Repeating product card with price and add-to-cart button.",
  width: 1440,
  height: 900,
  build: () => {
    const getProducts = api(
      "getProducts",
      "GET",
      "https://api.example.com/products",
      "pageLoad"
    );

    return {
      components: [
        comp(
          "container",
          "productCard",
          null,
          {
            repeat: {
              enabled: true,
              source: "getProducts.data.products",
              keyField: "id",
              layout: "grid",
              gap: 18,
              columns: { desktop: 4, tablet: 2, mobile: 1 },
              maxItems: 20,
              emptyText: "No products found.",
              loadingText: "Loading products…",
              errorText: "Could not load products."
            },
            design: {
              backgroundColor: "#ffffff",
              borderRadius: 14,
              borderColor: "#e2e8f0",
              borderWidth: 1,
              borderStyle: "solid"
            }
          },
          { x: 60, y: 60, w: 310, h: 360 }
        ),
        comp(
          "image",
          "productImage",
          "productCard",
          {
            source: "dynamic",
            asset: null,
            height: 190,
            fit: "cover",
            bindings: binding("src", "item.image")
          },
          { x: 0, y: 0, w: 310, h: 190 }
        ),
        comp(
          "heading",
          "productName",
          "productCard",
          {
            content: "{{item.name}}",
            size: 18,
            bindings: binding("content", "item.name")
          },
          { x: 16, y: 202, w: 278, h: 28 }
        ),
        comp(
          "text",
          "productPrice",
          "productCard",
          {
            content: "{{item.price}}",
            size: 15,
            bindings: binding("content", "item.price")
          },
          { x: 16, y: 232, w: 140, h: 24 }
        ),
        comp(
          "button",
          "productAdd",
          "productCard",
          {
            label: "Add to cart",
            onClick: [
              action({
                type: "incrementVariable",
                name: "cartCount",
                by: 1
              }),
              action({
                type: "notify",
                message: "Added to cart."
              })
            ]
          },
          { x: 16, y: 268, w: 140, h: 40 }
        )
      ],
      apis: [getProducts]
    };
  }
};

const contactTemplate: BuiltInTemplate = {
  id: "contact",
  name: "Contact form",
  category: "Forms",
  description:
    "Contact form with validation and API submission.",
  width: 1440,
  height: 900,
  suggestedRoute: "/contact",
  build: () => {
    const sendMessage = api(
      "sendMessage",
      "POST",
      "https://api.example.com/contact",
      "formSubmit"
    );

    return {
      components: [
        comp(
          "heading",
          "contactHeading",
          null,
          { content: "Contact us", size: 30 },
          { x: 480, y: 100, w: 480, h: 44 }
        ),
        comp(
          "text",
          "contactSubtitle",
          null,
          {
            content:
              "Send a message and we will get back to you.",
            size: 15
          },
          { x: 480, y: 150, w: 480, h: 28 }
        ),
        ...formGroup({
          id: "contactForm",
          layout: { x: 480, y: 210, w: 480, h: 520 },
          props: {
            name: "contactForm",
            padding: 0,
            submitLabel: "Send message",
            onSubmit: [
              action({
                type: "callApi",
                apiId: sendMessage.key,
                bodyFromForm: true
              }),
              action({
                type: "notify",
                message: "Message sent. Thank you!"
              })
            ]
          },
          fields: [
            {
              type: "input",
              id: "contactName",
              props: {
                label: "Name",
                placeholder: "Your name",
                fieldName: "name",
                required: true,
                validation: { required: true }
              }
            },
            {
              type: "input",
              id: "contactEmail",
              props: {
                label: "Email",
                placeholder: "you@example.com",
                inputType: "email",
                fieldName: "email",
                required: true,
                validation: {
                  required: true,
                  emailFormat: true
                }
              }
            },
            {
              type: "textarea",
              id: "contactMessage",
              props: {
                label: "Message",
                placeholder: "How can we help?",
                rows: 5,
                fieldName: "message",
                required: true,
                validation: {
                  required: true,
                  minLength: 10
                }
              }
            }
          ]
        })
      ],
      apis: [sendMessage]
    };
  }
};

const landingTemplate: BuiltInTemplate = {
  id: "landing",
  name: "Landing page",
  category: "General",
  description:
    "Hero section with call to action and feature cards.",
  width: 1440,
  height: 900,
  build: () => ({
    components: [
      comp(
        "heading",
        "landingHero",
        null,
        {
          content: "Build faster with Zyntax",
          size: 46,
          design: { textAlign: "center" }
        },
        { x: 320, y: 150, w: 800, h: 64 }
      ),
      comp(
        "text",
        "landingSubtitle",
        null,
        {
          content:
            "Design pages, connect your APIs and export a working React application.",
          size: 18,
          design: { textAlign: "center" }
        },
        { x: 360, y: 226, w: 720, h: 54 }
      ),
      comp(
        "button",
        "landingCta",
        null,
        {
          label: "Get started"
        },
        { x: 640, y: 300, w: 160, h: 48 }
      ),
      comp(
        "container",
        "landingFeature1",
        null,
        {
          design: {
            backgroundColor: "#eef2ff",
            borderRadius: 16
          }
        },
        { x: 160, y: 420, w: 340, h: 220 }
      ),
      comp(
        "heading",
        "landingFeature1Title",
        "landingFeature1",
        { content: "Visual forms", size: 20 },
        { x: 24, y: 28, w: 290, h: 32 }
      ),
      comp(
        "text",
        "landingFeature1Text",
        "landingFeature1",
        {
          content:
            "Build forms with validation and JSON request bodies without code.",
          size: 14
        },
        { x: 24, y: 72, w: 290, h: 110 }
      ),
      comp(
        "container",
        "landingFeature2",
        null,
        {
          design: {
            backgroundColor: "#ecfdf5",
            borderRadius: 16
          }
        },
        { x: 550, y: 420, w: 340, h: 220 }
      ),
      comp(
        "heading",
        "landingFeature2Title",
        "landingFeature2",
        { content: "API data", size: 20 },
        { x: 24, y: 28, w: 290, h: 32 }
      ),
      comp(
        "text",
        "landingFeature2Text",
        "landingFeature2",
        {
          content:
            "Connect REST APIs, bind responses and repeat components with arrays.",
          size: 14
        },
        { x: 24, y: 72, w: 290, h: 110 }
      ),
      comp(
        "container",
        "landingFeature3",
        null,
        {
          design: {
            backgroundColor: "#fff7ed",
            borderRadius: 16
          }
        },
        { x: 940, y: 420, w: 340, h: 220 }
      ),
      comp(
        "heading",
        "landingFeature3Title",
        "landingFeature3",
        { content: "React export", size: 20 },
        { x: 24, y: 28, w: 290, h: 32 }
      ),
      comp(
        "text",
        "landingFeature3Text",
        "landingFeature3",
        {
          content:
            "Export a standalone React project or push it to GitHub.",
          size: 14
        },
        { x: 24, y: 72, w: 290, h: 110 }
      ),
      comp(
        "text",
        "landingFooter",
        null,
        {
          content: "© 2026 Zyntax Application",
          size: 13,
          design: {
            textAlign: "center",
            textColor: "#64748b"
          }
        },
        { x: 420, y: 760, w: 600, h: 24 }
      )
    ],
    apis: []
  })
};

const notFoundTemplate: BuiltInTemplate = {
  id: "not-found",
  name: "404 page",
  category: "General",
  description: "Simple page not found screen.",
  width: 1440,
  height: 900,
  suggestedRoute: "/404",
  build: () => ({
    components: [
      comp(
        "heading",
        "notFoundCode",
        null,
        {
          content: "404",
          size: 84,
          design: { textAlign: "center" }
        },
        { x: 420, y: 220, w: 600, h: 110 }
      ),
      comp(
        "text",
        "notFoundText",
        null,
        {
          content: "The page you are looking for does not exist.",
          size: 18,
          design: { textAlign: "center" }
        },
        { x: 420, y: 350, w: 600, h: 32 }
      ),
      comp(
        "link",
        "notFoundHome",
        null,
        {
          label: "Go back home",
          href: "/",
          linkType: "internal"
        },
        { x: 660, y: 420, w: 120, h: 30 }
      )
    ],
    apis: []
  })
};

export const builtInTemplates: BuiltInTemplate[] = [
  loginTemplate,
  registerTemplate,
  forgotPasswordTemplate,
  dashboardTemplate,
  profileTemplate,
  videoWatchTemplate,
  videoCardTemplate,
  videoListingTemplate,
  productCardTemplate,
  contactTemplate,
  landingTemplate,
  notFoundTemplate
];

export const templateCategories: Array<
  "All" | TemplateCategory
> = [
  "All",
  "Authentication",
  "Forms",
  "Dashboard",
  "Media",
  "E-commerce",
  "General"
];

function uniqueId(
  base: string,
  used: Set<string>
): string {
  const stem =
    base.replace(/(?:-\d+|\d+)$/, "") || "component";

  if (!used.has(base)) {
    used.add(base);
    return base;
  }

  let index = 2;

  while (used.has(`${stem}${index}`)) index++;

  const candidate = `${stem}${index}`;
  used.add(candidate);
  return candidate;
}

function remapComponent(
  component: ComponentDefinition,
  apiMap: Map<string, string>,
  usedIds: Set<string>,
  offset: { x: number; y: number },
  parentMap: Map<string, string>
): ComponentDefinition {
  const next = {
    ...component,
    id: uniqueId(component.id, usedIds),
    parent:
      component.parent === null
        ? null
        : parentMap.get(component.parent) ?? component.parent
  } as ComponentDefinition;

  if (next.layout) {
    (
      next as { layout?: Record<string, unknown> }
    ).layout = {
      ...next.layout,
      x: (next.layout as { x: number }).x + offset.x,
      y: (next.layout as { y: number }).y + offset.y
    };
  }

  function remapWorkflow(
    workflow: unknown
  ): unknown {
    if (!Array.isArray(workflow)) return workflow;

    return workflow.map((item) => {
      if (!item || typeof item !== "object") return item;

      const record = item as Record<string, unknown>;

      if (
        (record.type === "callApi" ||
          record.type === "refreshApi") &&
        typeof record.apiId === "string"
      ) {
        return {
          ...record,
          apiId: apiMap.get(record.apiId) ?? record.apiId
        };
      }

      return record;
    });
  }

  if (next.onClick) {
    (next as { onClick?: unknown }).onClick =
      remapWorkflow(next.onClick);
  }

  if (next.type === "form") {
    (next as { onSubmit?: unknown }).onSubmit =
      remapWorkflow(next.onSubmit);
  }

  return next;
}

export interface AppliedTemplate {
  components: ComponentDefinition[];
  newApis: ApiConfig[];
}

/*
 * Apply a template to existing page components. Component IDs
 * are kept unique; API names that already exist are reused.
 */
export function instantiateTemplate(
  template: BuiltInTemplate,
  existingComponents: ComponentDefinition[],
  existingApis: ApiConfig[],
  offset: { x: number; y: number } = { x: 0, y: 0 }
): AppliedTemplate {
  const built = template.build();
  const usedIds = new Set(
    existingComponents.map((component) => component.id)
  );

  // Reserve keys generated by the template (they are fresh).
  const apiMap = new Map<string, string>();
  const newApis: ApiConfig[] = [];

  for (const apiConfig of built.apis) {
    const existing = existingApis.find(
      (item) => item.name === apiConfig.name
    );

    if (existing) {
      apiMap.set(apiConfig.key, existing.key);
    } else {
      apiMap.set(apiConfig.key, apiConfig.key);
      newApis.push(apiConfig);
    }
  }

  const parentMap = new Map<string, string>();

  for (const component of built.components) {
    parentMap.set(component.key, component.key);
    parentMap.set(component.id, component.key);
  }

  return {
    components: built.components.map((component) =>
      remapComponent(
        component,
        apiMap,
        usedIds,
        offset,
        parentMap
      )
    ),
    newApis
  };
}

export function templateComponentsForNewPage(
  template: BuiltInTemplate,
  existingApis: ApiConfig[]
): AppliedTemplate {
  return instantiateTemplate(
    template,
    [],
    existingApis,
    { x: 0, y: 0 }
  );
}

/*
 * Suggestion used when the template becomes a new page.
 */
export function templateRoute(
  template: BuiltInTemplate
): string {
  return template.suggestedRoute ?? "/";
}

export function templateParameters(
  template: BuiltInTemplate
): PageDefinition["parameters"] {
  const route = template.suggestedRoute ?? "";
  const params = routeParameters(route);

  if (params.length === 0) return undefined;

  return params.map((name) => ({
    name,
    sample: "101"
  }));
}

