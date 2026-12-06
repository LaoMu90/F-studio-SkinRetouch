import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {createServer as createViteServer} from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): {mimeType: string; data: string} | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  return {mimeType: match[1], data: match[2]};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '12mb'}));

  // AI Auto Portrait Retouch & Skin Analysis
  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const {imageDataUrl, styleMode = 'studio'} = req.body as {
        imageDataUrl?: string;
        styleMode?: 'natural' | 'studio' | 'editorial';
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({error: 'Thiếu dữ liệu ảnh để phân tích.'});
        return;
      }

      const parsed = parseDataUrl(imageDataUrl);
      if (!parsed) {
        res.status(400).json({error: 'Định dạng ảnh không hợp lệ (hỗ trợ JPEG, PNG, WebP).'});
        return;
      }

      const ai = getGeminiClient();

      const styleInstruction =
        styleMode === 'natural'
          ? 'Mức độ làm đẹp TỰ NHIÊN: ưu tiên giữ tối đa lỗ chân lông thật, làm dịu nhẹ mụn/bóng dầu (skinSmoothing khoảng 28-45, textureRestore khoảng 60-80), chỉnh ánh sáng cân bằng trong trẻo.'
          : styleMode === 'editorial'
            ? 'Mức độ TẠP CHÍ / THỜI TRANG: tạo chiều sâu khối sáng tối rõ nét, làm mịn da chuẩn cao cấp (skinSmoothing khoảng 55-72, textureRestore khoảng 55-75), kiểm soát bóng dầu mạnh, tương phản và màu sắc điện ảnh sang trọng.'
            : 'Mức độ STUDIO CHUYÊN NGHIỆP (chuẩn Evoto): làn da mịn mượt đều màu nhưng vẫn giữ kết cấu da tự nhiên (skinSmoothing khoảng 45-65, textureRestore khoảng 55-75), xóa khuyết điểm và giảm bóng dầu thông minh, nâng sắc da sáng rạng rỡ và cân bằng màu sắc hài hòa.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: parsed.mimeType,
                data: parsed.data,
              },
            },
            {
              text: `Bạn là chuyên gia retouch chân dung và chỉnh màu chuyên nghiệp (tương đương quy trình tách tần số Frequency Separation trong Evoto & Capture One).
Hãy phân tích kỹ bức ảnh chân dung này:
1. Đánh giá tình trạng da (độ bóng dầu ở trán/mũi/má, độ không đều màu/ửng đỏ, khuyết điểm/mụn/tàn nhang, quầng thâm mắt) và ánh sáng/cân bằng trắng hiện tại.
2. Xác định tọa độ tương đối (từ 0.0 đến 1.0 theo chiều rộng/cao ảnh) của khuôn mặt chính (face), mắt trái (leftEye), mắt phải (rightEye), và vùng miệng/môi (mouth) để bảo vệ độ nét của mắt/môi khi làm mịn da. Nếu không có khuôn mặt rõ ràng, đặt hasFace = false.
3. Đề xuất thông số retouch da và chỉnh màu chính xác cho ảnh này theo phong cách sau: ${styleInstruction}
4. Viết nhận xét ngắn gọn (2 câu tiếng Việt, tự nhiên, chuyên môn nhiếp ảnh) giải thích điểm yếu ảnh gốc và cách bạn đã tinh chỉnh.`,
            },
          ],
        },
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {type: Type.STRING},
              hasFace: {type: Type.BOOLEAN},
              faceRegions: {
                type: Type.OBJECT,
                properties: {
                  face: {
                    type: Type.OBJECT,
                    properties: {
                      cx: {type: Type.NUMBER},
                      cy: {type: Type.NUMBER},
                      rx: {type: Type.NUMBER},
                      ry: {type: Type.NUMBER},
                    },
                    required: ['cx', 'cy', 'rx', 'ry'],
                  },
                  leftEye: {
                    type: Type.OBJECT,
                    properties: {
                      cx: {type: Type.NUMBER},
                      cy: {type: Type.NUMBER},
                      rx: {type: Type.NUMBER},
                      ry: {type: Type.NUMBER},
                    },
                    required: ['cx', 'cy', 'rx', 'ry'],
                  },
                  rightEye: {
                    type: Type.OBJECT,
                    properties: {
                      cx: {type: Type.NUMBER},
                      cy: {type: Type.NUMBER},
                      rx: {type: Type.NUMBER},
                      ry: {type: Type.NUMBER},
                    },
                    required: ['cx', 'cy', 'rx', 'ry'],
                  },
                  mouth: {
                    type: Type.OBJECT,
                    properties: {
                      cx: {type: Type.NUMBER},
                      cy: {type: Type.NUMBER},
                      rx: {type: Type.NUMBER},
                      ry: {type: Type.NUMBER},
                    },
                    required: ['cx', 'cy', 'rx', 'ry'],
                  },
                },
                required: ['face', 'leftEye', 'rightEye', 'mouth'],
              },
              retouch: {
                type: Type.OBJECT,
                properties: {
                  skinSmoothing: {type: Type.NUMBER, description: '0 to 100'},
                  textureRestore: {type: Type.NUMBER, description: '0 to 100'},
                  blemishRemoval: {type: Type.NUMBER, description: '0 to 100'},
                  skinEvenness: {type: Type.NUMBER, description: '0 to 100'},
                  oilControl: {type: Type.NUMBER, description: '0 to 100'},
                  skinRadiance: {type: Type.NUMBER, description: '-30 to 40'},
                  skinWarmth: {type: Type.NUMBER, description: '-25 to 25'},
                  underEye: {type: Type.NUMBER, description: '0 to 100'},
                  eyeClarity: {type: Type.NUMBER, description: '0 to 100'},
                  lipNatural: {type: Type.NUMBER, description: '0 to 100'},
                },
                required: [
                  'skinSmoothing',
                  'textureRestore',
                  'blemishRemoval',
                  'skinEvenness',
                  'oilControl',
                  'skinRadiance',
                  'skinWarmth',
                  'underEye',
                  'eyeClarity',
                  'lipNatural',
                ],
              },
              color: {
                type: Type.OBJECT,
                properties: {
                  temp: {type: Type.NUMBER, description: '-50 to 50'},
                  tint: {type: Type.NUMBER, description: '-40 to 40'},
                  exposure: {type: Type.NUMBER, description: '-1.2 to 1.2'},
                  contrast: {type: Type.NUMBER, description: '-40 to 50'},
                  highlights: {type: Type.NUMBER, description: '-70 to 40'},
                  shadows: {type: Type.NUMBER, description: '-40 to 70'},
                  whites: {type: Type.NUMBER, description: '-40 to 40'},
                  blacks: {type: Type.NUMBER, description: '-40 to 40'},
                  clarity: {type: Type.NUMBER, description: '-25 to 35'},
                  dehaze: {type: Type.NUMBER, description: '-20 to 30'},
                  vibrance: {type: Type.NUMBER, description: '-30 to 45'},
                  saturation: {type: Type.NUMBER, description: '-30 to 30'},
                  sharpening: {type: Type.NUMBER, description: '0 to 60'},
                  vignette: {type: Type.NUMBER, description: '-45 to 20'},
                },
                required: [
                  'temp',
                  'tint',
                  'exposure',
                  'contrast',
                  'highlights',
                  'shadows',
                  'whites',
                  'blacks',
                  'clarity',
                  'dehaze',
                  'vibrance',
                  'saturation',
                  'sharpening',
                  'vignette',
                ],
              },
            },
            required: ['summary', 'hasFace', 'faceRegions', 'retouch', 'color'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsedJson = JSON.parse(rawText);
      res.json(parsedJson);
    } catch (error: unknown) {
      const err = error as {message?: string; status?: number};
      if (err?.message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }
      console.error('AI analyze error:', err);
      res.status(err?.status && err.status >= 400 ? err.status : 500).json({
        error: 'Không thể hoàn tất phân tích AI lúc này. Vui lòng thử lại sau giây lát.',
      });
    }
  });

  // AI Natural-Language Professional Color Grading
  app.post('/api/ai/grade', async (req, res) => {
    try {
      const {imageDataUrl, prompt} = req.body as {
        imageDataUrl?: string;
        prompt?: string;
      };

      if (!imageDataUrl || !prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({error: 'Vui lòng cung cấp ảnh và mô tả phong cách màu sắc mong muốn.'});
        return;
      }

      const parsed = parseDataUrl(imageDataUrl);
      if (!parsed) {
        res.status(400).json({error: 'Định dạng ảnh không hợp lệ.'});
        return;
      }

      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: parsed.mimeType,
                data: parsed.data,
              },
            },
            {
              text: `Bạn là chuyên gia Colorist hàng đầu (DaVinci Resolve / Capture One / Evoto).
Dựa trên bức ảnh hiện tại và yêu cầu chỉnh màu từ người dùng: "${prompt.trim()}"
Hãy tạo một công thức màu chuyên nghiệp gồm:
- Tên công thức màu ngắn gọn (presetName, tiếng Việt hoặc tên film quốc tế dễ hiểu)
- Mô tả ngắn 1-2 câu tiếng Việt về tông màu vừa thiết kế (summary)
- Thông số ánh sáng & màu cơ bản (color)
- Phân cấp màu 3 vùng (grading: shadows, midtones, highlights với hue 0-360 và sat 0-60)
- Tinh chỉnh HSL nổi bật cho 3 kênh chính: orange (da người), green (lá cây/phông), blue (bầu trời/vùng lạnh) với h (-40..40), s (-60..60), l (-40..40)
- Giữ da mặt tự nhiên, tránh cháy sáng hoặc ám màu quá gắt trừ khi người dùng yêu cầu phong cách nghệ thuật mạnh.`,
            },
          ],
        },
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              presetName: {type: Type.STRING},
              summary: {type: Type.STRING},
              color: {
                type: Type.OBJECT,
                properties: {
                  temp: {type: Type.NUMBER},
                  tint: {type: Type.NUMBER},
                  exposure: {type: Type.NUMBER},
                  contrast: {type: Type.NUMBER},
                  highlights: {type: Type.NUMBER},
                  shadows: {type: Type.NUMBER},
                  whites: {type: Type.NUMBER},
                  blacks: {type: Type.NUMBER},
                  clarity: {type: Type.NUMBER},
                  dehaze: {type: Type.NUMBER},
                  vibrance: {type: Type.NUMBER},
                  saturation: {type: Type.NUMBER},
                  grain: {type: Type.NUMBER},
                  vignette: {type: Type.NUMBER},
                },
                required: [
                  'temp',
                  'tint',
                  'exposure',
                  'contrast',
                  'highlights',
                  'shadows',
                  'whites',
                  'blacks',
                  'clarity',
                  'dehaze',
                  'vibrance',
                  'saturation',
                  'grain',
                  'vignette',
                ],
              },
              grading: {
                type: Type.OBJECT,
                properties: {
                  shadowHue: {type: Type.NUMBER},
                  shadowSat: {type: Type.NUMBER},
                  midtoneHue: {type: Type.NUMBER},
                  midtoneSat: {type: Type.NUMBER},
                  highlightHue: {type: Type.NUMBER},
                  highlightSat: {type: Type.NUMBER},
                },
                required: [
                  'shadowHue',
                  'shadowSat',
                  'midtoneHue',
                  'midtoneSat',
                  'highlightHue',
                  'highlightSat',
                ],
              },
              hslFocus: {
                type: Type.OBJECT,
                properties: {
                  orange: {
                    type: Type.OBJECT,
                    properties: {h: {type: Type.NUMBER}, s: {type: Type.NUMBER}, l: {type: Type.NUMBER}},
                    required: ['h', 's', 'l'],
                  },
                  green: {
                    type: Type.OBJECT,
                    properties: {h: {type: Type.NUMBER}, s: {type: Type.NUMBER}, l: {type: Type.NUMBER}},
                    required: ['h', 's', 'l'],
                  },
                  blue: {
                    type: Type.OBJECT,
                    properties: {h: {type: Type.NUMBER}, s: {type: Type.NUMBER}, l: {type: Type.NUMBER}},
                    required: ['h', 's', 'l'],
                  },
                },
                required: ['orange', 'green', 'blue'],
              },
            },
            required: ['presetName', 'summary', 'color', 'grading', 'hslFocus'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsedJson = JSON.parse(rawText);
      res.json(parsedJson);
    } catch (error: unknown) {
      const err = error as {message?: string; status?: number};
      if (err?.message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }
      console.error('AI grade error:', err);
      res.status(err?.status && err.status >= 400 ? err.status : 500).json({
        error: 'Không thể tạo công thức màu AI lúc này. Vui lòng thử lại.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : {server: httpServer},
        ws: {server: httpServer},
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`F-studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
